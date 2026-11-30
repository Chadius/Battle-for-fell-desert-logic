import { beforeEach, describe, expect, it } from "vitest"
import { SquaddieActionResultCalculator } from "./squaddieActionResultCalculator.js"
import { DegreeOfSuccess } from "../../../degreesOfSuccess/degreeOfSuccess.js"
import {
    HowToDetermineDegreeOfSuccess,
    type SquaddieAction,
    SquaddieActionService,
} from "../../squaddieAction.js"
import { SquaddieActionManager } from "../../squaddieActionManager.js"
import { OutOfBattleSquaddieService } from "../../../squaddie/outOfBattle/outOfBattleSquaddie.js"
import type { OutOfBattleSquaddieManager } from "../../../squaddie/outOfBattle/outOfBattleSquaddieManager.js"
import { InBattleSquaddieManager } from "../../../squaddie/inBattle/inBattleSquaddieManager.js"
import { InBattleSquaddieCollectionService } from "../../../squaddie/inBattle/inBattleSquaddieCollection.js"
import { AttributeScore } from "../../../proficiency/attributeScore.js"
import {
    ProficiencyLevel,
    ProficiencyType,
} from "../../../proficiency/proficiencyLevel.js"
import { ActionRange } from "../../actionRange.js"
import { CoordinateGeneratorShape } from "../../../coordinateMap/shape.js"
import { SquaddieActionCollectionService } from "../../squaddieActionCollection.js"
import { SquaddieAffiliation } from "../../../affiliation/affiliation.js"
import { OutOfBattleSquaddieTestSetup } from "../../../testUtils/outOfBattleSquaddieTestSetup.js"
import { BattleSquaddieIdService } from "../../../squaddie/inBattle/battleSquaddieId.js"

describe("SquaddieActionResultCalculator.calculateForecastedResults", () => {
    let inBattleSquaddieManager: InBattleSquaddieManager
    let outOfBattleSquaddieManager: OutOfBattleSquaddieManager
    let actionManager: SquaddieActionManager
    let actor: { inBattleSquaddieId: number; outOfBattleSquaddieId: string }
    let target: {
        inBattleSquaddieId: number
        outOfBattleSquaddieId: string
    }
    let testAction: SquaddieAction

    beforeEach(() => {
        const outOfBattleSquaddieManagerResult =
            OutOfBattleSquaddieTestSetup.createManagerWithTestAttributeSheet({
                sheetId: "soldier",
                attributeSheetOptions: {
                    distancePerAction: 2,
                    maxHitPoints: 5,
                    attributeScores: {
                        [AttributeScore.BODY]: 5,
                        [AttributeScore.MIND]: 7,
                        [AttributeScore.SOUL]: 3,
                    },
                    proficiencyLevels: {
                        [ProficiencyType.DEFEND_BODY]: ProficiencyLevel.NOVICE,
                        [ProficiencyType.SKILL_BODY]: ProficiencyLevel.EXPERT,
                    },
                    rank: 3,
                },
            })
        outOfBattleSquaddieManager = outOfBattleSquaddieManagerResult.manager

        const actorSquaddie = OutOfBattleSquaddieService.new({
            id: "actor",
            actionIds: ["test-action"],
            attributeSheetId: "soldier",
            affiliation: SquaddieAffiliation.PLAYER,
        })
        outOfBattleSquaddieManager.addOrUpdateSquaddie(actorSquaddie)

        const targetSquaddie = OutOfBattleSquaddieService.new({
            id: "target",
            actionIds: [],
            attributeSheetId: "soldier",
            affiliation: SquaddieAffiliation.ENEMY,
        })
        outOfBattleSquaddieManager.addOrUpdateSquaddie(targetSquaddie)

        const inBattleCollection = InBattleSquaddieCollectionService.new()
        inBattleSquaddieManager = new InBattleSquaddieManager(
            inBattleCollection,
            outOfBattleSquaddieManager
        )

        const { inBattleSquaddieId: actorId } =
            inBattleSquaddieManager.createNewSquaddie({
                outOfBattleSquaddieId: "actor",
            })
        actor = {
            inBattleSquaddieId: actorId,
            outOfBattleSquaddieId: "actor",
        }

        const { inBattleSquaddieId: targetId } =
            inBattleSquaddieManager.createNewSquaddie({
                outOfBattleSquaddieId: "target",
            })
        target = {
            inBattleSquaddieId: targetId,
            outOfBattleSquaddieId: "target",
        }

        testAction = SquaddieActionService.new({
            id: "test-action",
            proficiency: ProficiencyType.WEAPON_MARTIAL,
            targeting: {
                range: ActionRange.MELEE,
                shape: CoordinateGeneratorShape.BLOOM,
                affiliationRelationship: {
                    self: false,
                    friend: false,
                    foe: true,
                },
            },
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {
                    actionPoints: { spent: 1 },
                },
            },
            effectOnTarget: {
                [DegreeOfSuccess.SUCCESS]: {
                    damage: {
                        raw: 2,
                        targetProficiency: ProficiencyType.ARMOR,
                        attributeScoreType: AttributeScore.BODY,
                    },
                },
            },
        })

        actionManager = new SquaddieActionManager(
            SquaddieActionCollectionService.new()
        )
        actionManager.addOrUpdate(testAction)
    })

    describe("when the roll could critically hit or fail but the action can only succeed", () => {
        it("reports only Success, at 36/36", () => {
            const results =
                SquaddieActionResultCalculator.calculateForecastedResults({
                    actor,
                    targets: [target],
                    action: {
                        id: testAction.id,
                        manager: actionManager,
                    },
                    inBattleSquaddieManager,
                })

            expect(
                results.map((result) => [
                    result.degreeOfSuccess,
                    result.chanceOutOf36,
                ])
            ).toEqual([[DegreeOfSuccess.SUCCESS, 36]])
        })
    })

    it("handles multiple targets", () => {
        const target2Squaddie = OutOfBattleSquaddieService.new({
            id: "target2",
            actionIds: [],
            attributeSheetId: "soldier",
            affiliation: SquaddieAffiliation.ENEMY,
        })
        outOfBattleSquaddieManager.addOrUpdateSquaddie(target2Squaddie)

        const { inBattleSquaddieId: target2Id } =
            inBattleSquaddieManager.createNewSquaddie({
                outOfBattleSquaddieId: "target2",
            })
        const target2 = {
            inBattleSquaddieId: target2Id,
            outOfBattleSquaddieId: "target2",
        }

        const results =
            SquaddieActionResultCalculator.calculateForecastedResults({
                actor,
                targets: [target, target2],
                action: {
                    id: testAction.id,
                    manager: actionManager,
                },
                inBattleSquaddieManager,
            })

        const target1Results = results.filter((r) =>
            BattleSquaddieIdService.isSameSquaddie(r.battleSquaddieId, target)
        )
        const target2Results = results.filter((r) =>
            BattleSquaddieIdService.isSameSquaddie(r.battleSquaddieId, target2)
        )

        expect(target1Results.length).toBeGreaterThan(0)
        expect(target2Results.length).toBeGreaterThan(0)
    })

    describe("modifierBreakdown", () => {
        it("modifierBreakdown is undefined for non-roll-to-hit actions", () => {
            const healAction = SquaddieActionService.new({
                id: "heal-action",
                proficiency: ProficiencyType.SKILL_BODY,
                howToDetermineDegreeOfSuccess:
                    HowToDetermineDegreeOfSuccess.AUTOMATIC_SUCCESS,
                targeting: {
                    range: ActionRange.MELEE,
                    shape: CoordinateGeneratorShape.BLOOM,
                    affiliationRelationship: {
                        self: true,
                        friend: true,
                        foe: false,
                    },
                },
                effectOnActor: {
                    [DegreeOfSuccess.SUCCESS]: {
                        actionPoints: { spent: 2 },
                    },
                },
                effectOnTarget: {
                    [DegreeOfSuccess.SUCCESS]: {
                        healing: { raw: 2 },
                    },
                },
            })
            actionManager.addOrUpdate(healAction)

            const results =
                SquaddieActionResultCalculator.calculateForecastedResults({
                    actor,
                    targets: [actor],
                    action: {
                        id: healAction.id,
                        manager: actionManager,
                    },
                    inBattleSquaddieManager,
                })

            for (const result of results) {
                expect(result.modifierBreakdown).toBeUndefined()
            }
        })

        it("modifierBreakdown is defined for roll-to-hit weapon actions", () => {
            const results =
                SquaddieActionResultCalculator.calculateForecastedResults({
                    actor,
                    targets: [target],
                    action: {
                        id: testAction.id,
                        manager: actionManager,
                    },
                    inBattleSquaddieManager,
                })

            for (const result of results) {
                expect(result.modifierBreakdown).toBeDefined()
            }
        })

        it("all four fields are present in modifierBreakdown", () => {
            const results =
                SquaddieActionResultCalculator.calculateForecastedResults({
                    actor,
                    targets: [target],
                    action: {
                        id: testAction.id,
                        manager: actionManager,
                    },
                    inBattleSquaddieManager,
                })

            for (const result of results) {
                expect(result.modifierBreakdown).toEqual(
                    expect.objectContaining({
                        actorProficiencyBonus: expect.any(Number),
                        targetDefensiveBonus: expect.any(Number),
                        multipleAttackPenalty: expect.any(Number),
                        netModifier: expect.any(Number),
                    })
                )
            }
        })

        it("multipleAttackPenalty is 0 when no previous weapon attacks", () => {
            const results =
                SquaddieActionResultCalculator.calculateForecastedResults({
                    actor,
                    targets: [target],
                    action: {
                        id: testAction.id,
                        manager: actionManager,
                    },
                    inBattleSquaddieManager,
                })

            expect(results[0].modifierBreakdown!.multipleAttackPenalty).toBe(0)
        })

        it("multipleAttackPenalty is 3 when one previous weapon attack", () => {
            inBattleSquaddieManager.incrementAttackContributionThisTurn({
                battleSquaddieId: actor,
                amount: 1,
            })

            const results =
                SquaddieActionResultCalculator.calculateForecastedResults({
                    actor,
                    targets: [target],
                    action: {
                        id: testAction.id,
                        manager: actionManager,
                    },
                    inBattleSquaddieManager,
                })

            expect(results[0].modifierBreakdown!.multipleAttackPenalty).toBe(3)
        })

        it("multipleAttackPenalty is 6 when two or more previous weapon attacks", () => {
            inBattleSquaddieManager.incrementAttackContributionThisTurn({
                battleSquaddieId: actor,
                amount: 2,
            })

            const results =
                SquaddieActionResultCalculator.calculateForecastedResults({
                    actor,
                    targets: [target],
                    action: {
                        id: testAction.id,
                        manager: actionManager,
                    },
                    inBattleSquaddieManager,
                })

            expect(results[0].modifierBreakdown!.multipleAttackPenalty).toBe(6)
        })

        it("multipleAttackPenalty is 0 for actions that do not apply MAP", () => {
            inBattleSquaddieManager.incrementAttackContributionThisTurn({
                battleSquaddieId: actor,
                amount: 2,
            })

            const skillAction = SquaddieActionService.new({
                id: "skill-action",
                proficiency: ProficiencyType.SKILL_BODY,
                howToDetermineDegreeOfSuccess:
                    HowToDetermineDegreeOfSuccess.ACTOR_ROLLS_TO_HIT,
                multipleAttackPenalty: {
                    applies: false,
                },
                targeting: {
                    range: ActionRange.MELEE,
                    shape: CoordinateGeneratorShape.BLOOM,
                    affiliationRelationship: {
                        self: false,
                        friend: false,
                        foe: true,
                    },
                },
                effectOnActor: {
                    [DegreeOfSuccess.SUCCESS]: {
                        actionPoints: { spent: 1 },
                    },
                },
                effectOnTarget: {
                    [DegreeOfSuccess.SUCCESS]: {
                        damage: {
                            raw: 1,
                            targetProficiency: ProficiencyType.ARMOR,
                            attributeScoreType: AttributeScore.BODY,
                        },
                    },
                },
            })
            actionManager.addOrUpdate(skillAction)

            const results =
                SquaddieActionResultCalculator.calculateForecastedResults({
                    actor,
                    targets: [target],
                    action: {
                        id: skillAction.id,
                        manager: actionManager,
                    },
                    inBattleSquaddieManager,
                })

            for (const result of results) {
                expect(result.modifierBreakdown!.multipleAttackPenalty).toBe(0)
            }
        })

        it("netModifier equals actorProficiencyBonus minus targetDefensiveBonus minus multipleAttackPenalty", () => {
            const results =
                SquaddieActionResultCalculator.calculateForecastedResults({
                    actor,
                    targets: [target],
                    action: {
                        id: testAction.id,
                        manager: actionManager,
                    },
                    inBattleSquaddieManager,
                })

            const breakdown = results[0].modifierBreakdown!
            const {
                actorProficiencyBonus,
                targetDefensiveBonus,
                multipleAttackPenalty,
                netModifier,
            } = breakdown

            expect(netModifier).toBe(
                actorProficiencyBonus -
                    targetDefensiveBonus -
                    multipleAttackPenalty
            )
            expect(actorProficiencyBonus).toBe(3)
            expect(targetDefensiveBonus).toBe(3)
            expect(multipleAttackPenalty).toBe(0)
            expect(netModifier).toBe(0)
        })
    })
})
