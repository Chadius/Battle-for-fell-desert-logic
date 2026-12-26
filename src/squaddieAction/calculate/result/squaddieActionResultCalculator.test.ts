import { beforeEach, describe, expect, it } from "vitest"
import { SquaddieActionResultCalculator } from "./squaddieActionResultCalculator.js"
import { DegreeOfSuccess } from "../../../degreesOfSuccess/degreeOfSuccess.js"
import { RollGenerator } from "../roll/rollGenerator.js"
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
import { SquaddieIdConverterService } from "../../../squaddie/idConverterService.js"
import { SquaddieAffiliation } from "../../../affiliation/affiliation.js"
import { OutOfBattleSquaddieTestSetup } from "../../../testUtils/outOfBattleSquaddieTestSetup.js"
import { ApplySquaddieChangeService } from "../../apply/applySquaddieChangeService"
import {
    type BattleSquaddieId,
    BattleSquaddieIdService,
} from "../../../squaddie/inBattle/battleSquaddieId.js"
import type { SquaddieChange } from "./squaddieChange.js"
import {
    SquaddieConditionService,
    SquaddieConditionSource,
    SquaddieConditionType,
} from "../../../proficiency/squaddieCondition.js"

const getNetDamageTo = (
    battleSquaddieId: BattleSquaddieId,
    targetResult: { squaddieChanges: SquaddieChange[] } | undefined
): number | undefined =>
    targetResult?.squaddieChanges.find(
        (change) =>
            change.damage != undefined &&
            BattleSquaddieIdService.isSameSquaddie(
                change.battleSquaddieId,
                battleSquaddieId
            )
    )?.damage?.net

describe("SquaddieActionResultCalculator", () => {
    describe("calculateDegreeOfSuccessForTargets", () => {
        describe("base calculations without max/min rolls", () => {
            it("returns SUCCESS when roll total + modifier is non-negative", () => {
                const actorRoll: [number, number] = [3, 4]
                const targetModifiers = new Map([["target1", -2]])

                const result =
                    SquaddieActionResultCalculator.calculateDegreeOfSuccessForTargets(
                        {
                            actorRoll,
                            targetModifierDifferences: targetModifiers,
                        }
                    )

                expect(result.get("target1")).toBe(DegreeOfSuccess.SUCCESS)
            })

            it("returns CRITICAL when roll total + modifier >= 6", () => {
                const actorRoll: [number, number] = [5, 4]
                const targetModifiers = new Map([["target1", -2]])

                const result =
                    SquaddieActionResultCalculator.calculateDegreeOfSuccessForTargets(
                        {
                            actorRoll,
                            targetModifierDifferences: targetModifiers,
                        }
                    )

                expect(result.get("target1")).toBe(DegreeOfSuccess.CRITICAL)
            })

            it("returns FAILURE when roll total + modifier is negative", () => {
                const actorRoll: [number, number] = [2, 2]
                const targetModifiers = new Map([["target1", -6]])

                const result =
                    SquaddieActionResultCalculator.calculateDegreeOfSuccessForTargets(
                        {
                            actorRoll,
                            targetModifierDifferences: targetModifiers,
                        }
                    )

                expect(result.get("target1")).toBe(DegreeOfSuccess.FAILURE)
            })

            it("returns BOTCH when roll total + modifier <= -6", () => {
                const actorRoll: [number, number] = [1, 2]
                const targetModifiers = new Map([["target1", -10]])

                const result =
                    SquaddieActionResultCalculator.calculateDegreeOfSuccessForTargets(
                        {
                            actorRoll,
                            targetModifierDifferences: targetModifiers,
                        }
                    )

                expect(result.get("target1")).toBe(DegreeOfSuccess.BOTCH)
            })
        })

        describe("max roll adjustments", () => {
            it("increases degree by 1 when actor rolls max (6, 6)", () => {
                const actorRoll: [number, number] = [6, 6]
                const targetModifiers = new Map([["target1", -10]])

                const result =
                    SquaddieActionResultCalculator.calculateDegreeOfSuccessForTargets(
                        {
                            actorRoll,
                            targetModifierDifferences: targetModifiers,
                        }
                    )

                expect(result.get("target1")).toBe(DegreeOfSuccess.CRITICAL)
            })
        })

        describe("min roll adjustments", () => {
            it("decreases degree by 1 when actor rolls min (1, 1)", () => {
                const actorRoll: [number, number] = [1, 1]
                const targetModifiers = new Map([["target1", 5]])

                const result =
                    SquaddieActionResultCalculator.calculateDegreeOfSuccessForTargets(
                        {
                            actorRoll,
                            targetModifierDifferences: targetModifiers,
                        }
                    )

                expect(result.get("target1")).toBe(DegreeOfSuccess.SUCCESS)
            })
        })

        describe("degree redistribution", () => {
            it("converts BOTCH to FAILURE when BOTCH not supported", () => {
                const actorRoll: [number, number] = [1, 2]
                const targetModifiers = new Map([["target1", -10]])
                const supportedDegrees = [
                    DegreeOfSuccess.CRITICAL,
                    DegreeOfSuccess.SUCCESS,
                    DegreeOfSuccess.FAILURE,
                ]

                const result =
                    SquaddieActionResultCalculator.calculateDegreeOfSuccessForTargets(
                        {
                            actorRoll,
                            targetModifierDifferences: targetModifiers,
                            supportedDegreesOfSuccess: supportedDegrees,
                        }
                    )

                expect(result.get("target1")).toBe(DegreeOfSuccess.FAILURE)
            })

            it("converts FAILURE to SUCCESS when FAILURE not supported", () => {
                const actorRoll: [number, number] = [2, 2]
                const targetModifiers = new Map([["target1", -6]])
                const supportedDegrees = [
                    DegreeOfSuccess.CRITICAL,
                    DegreeOfSuccess.SUCCESS,
                    DegreeOfSuccess.BOTCH,
                ]

                const result =
                    SquaddieActionResultCalculator.calculateDegreeOfSuccessForTargets(
                        {
                            actorRoll,
                            targetModifierDifferences: targetModifiers,
                            supportedDegreesOfSuccess: supportedDegrees,
                        }
                    )

                expect(result.get("target1")).toBe(DegreeOfSuccess.SUCCESS)
            })

            it("keeps BOTCH when BOTCH supported even if FAILURE not supported", () => {
                const actorRoll: [number, number] = [1, 2]
                const targetModifiers = new Map([["target1", -10]])
                const supportedDegrees = [
                    DegreeOfSuccess.CRITICAL,
                    DegreeOfSuccess.SUCCESS,
                    DegreeOfSuccess.BOTCH,
                ]

                const result =
                    SquaddieActionResultCalculator.calculateDegreeOfSuccessForTargets(
                        {
                            actorRoll,
                            targetModifierDifferences: targetModifiers,
                            supportedDegreesOfSuccess: supportedDegrees,
                        }
                    )

                expect(result.get("target1")).toBe(DegreeOfSuccess.BOTCH)
            })

            it("converts BOTCH to SUCCESS when both BOTCH and FAILURE not supported", () => {
                const actorRoll: [number, number] = [1, 2]
                const targetModifiers = new Map([["target1", -10]])
                const supportedDegrees = [
                    DegreeOfSuccess.CRITICAL,
                    DegreeOfSuccess.SUCCESS,
                ]

                const result =
                    SquaddieActionResultCalculator.calculateDegreeOfSuccessForTargets(
                        {
                            actorRoll,
                            targetModifierDifferences: targetModifiers,
                            supportedDegreesOfSuccess: supportedDegrees,
                        }
                    )

                expect(result.get("target1")).toBe(DegreeOfSuccess.SUCCESS)
            })

            it("converts CRITICAL to SUCCESS when CRITICAL not supported", () => {
                const actorRoll: [number, number] = [5, 4]
                const targetModifiers = new Map([["target1", -2]])
                const supportedDegrees = [
                    DegreeOfSuccess.SUCCESS,
                    DegreeOfSuccess.FAILURE,
                    DegreeOfSuccess.BOTCH,
                ]

                const result =
                    SquaddieActionResultCalculator.calculateDegreeOfSuccessForTargets(
                        {
                            actorRoll,
                            targetModifierDifferences: targetModifiers,
                            supportedDegreesOfSuccess: supportedDegrees,
                        }
                    )

                expect(result.get("target1")).toBe(DegreeOfSuccess.SUCCESS)
            })
        })

        describe("multiple targets", () => {
            it("calculates degree for each target independently", () => {
                const actorRoll: [number, number] = [4, 3]
                const targetModifiers = new Map([
                    ["weakTarget", 2],
                    ["normalTarget", -2],
                    ["strongTarget", -8],
                ])

                const result =
                    SquaddieActionResultCalculator.calculateDegreeOfSuccessForTargets(
                        {
                            actorRoll,
                            targetModifierDifferences: targetModifiers,
                        }
                    )

                expect(result.get("weakTarget")).toBe(DegreeOfSuccess.CRITICAL)
                expect(result.get("normalTarget")).toBe(DegreeOfSuccess.SUCCESS)
                expect(result.get("strongTarget")).toBe(DegreeOfSuccess.FAILURE)
            })
        })
    })

    describe("calculateActionResultsWithRolls", () => {
        let inBattleSquaddieManager: InBattleSquaddieManager
        let outOfBattleSquaddieManager: OutOfBattleSquaddieManager
        let actionManager: SquaddieActionManager
        let actor: { inBattleSquaddieId: number; outOfBattleSquaddieId: string }
        let target: {
            inBattleSquaddieId: number
            outOfBattleSquaddieId: string
        }
        let rollGenerator: RollGenerator
        let testAction: SquaddieAction

        beforeEach(() => {
            const outOfBattleSquaddieManagerResult =
                OutOfBattleSquaddieTestSetup.createManagerWithTestAttributeSheet(
                    {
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
                                [ProficiencyType.DEFEND_BODY]:
                                    ProficiencyLevel.NOVICE,
                                [ProficiencyType.SKILL_BODY]:
                                    ProficiencyLevel.EXPERT,
                            },
                            rank: 3,
                        },
                    }
                )
            outOfBattleSquaddieManager =
                outOfBattleSquaddieManagerResult.manager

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

        it("rolls 2d6 and returns the roll values", () => {
            rollGenerator = new RollGenerator([4, 5])

            const result =
                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor,
                    targets: [target],
                    action: { id: testAction.id },
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    rollGenerator,
                })

            expect(result.actorRoll).toEqual([4, 5])
        })

        it("calculates degree of success for each target", () => {
            rollGenerator = new RollGenerator([3, 4])

            const result =
                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor,
                    targets: [target],
                    action: { id: testAction.id },
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    rollGenerator,
                })

            const targetKey = SquaddieIdConverterService.squaddieIdToKey(target)
            expect(result.targetResults.has(targetKey)).toBe(true)
            expect(result.targetResults.get(targetKey)?.degreeOfSuccess).toBe(
                DegreeOfSuccess.SUCCESS
            )
        })

        it("deals the action's damage to the target", () => {
            rollGenerator = new RollGenerator([3, 4])

            const result =
                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor,
                    targets: [target],
                    action: { id: testAction.id },
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    rollGenerator,
                })

            const targetKey = SquaddieIdConverterService.squaddieIdToKey(target)
            const targetResult = result.targetResults.get(targetKey)

            expect(getNetDamageTo(target, targetResult)).toBe(2)
        })

        it("hits a lightly armored target and misses a heavily armored one with the same roll", () => {
            rollGenerator = new RollGenerator([3, 4])

            const armoredSquaddie = OutOfBattleSquaddieService.new({
                id: "armored-target",
                actionIds: [],
                attributeSheetId: "soldier",
                affiliation: SquaddieAffiliation.ENEMY,
            })
            outOfBattleSquaddieManager.addOrUpdateSquaddie(armoredSquaddie)

            const { inBattleSquaddieId: armoredTargetId } =
                inBattleSquaddieManager.createNewSquaddie({
                    outOfBattleSquaddieId: "armored-target",
                })
            const armoredTarget = {
                inBattleSquaddieId: armoredTargetId,
                outOfBattleSquaddieId: "armored-target",
            }

            inBattleSquaddieManager.addConditionsToSquaddie({
                battleSquaddieId: armoredTarget,
                conditions: [
                    SquaddieConditionService.new({
                        type: SquaddieConditionType.ARMOR,
                        amount: { amount: 9 },
                        duration: undefined,
                        source: SquaddieConditionSource.PHYSICAL,
                    }),
                ],
            })
            const missableAction = SquaddieActionService.new({
                ...testAction,
                id: "missable-action",
                degreesOfSuccess: [
                    DegreeOfSuccess.SUCCESS,
                    DegreeOfSuccess.FAILURE,
                ],
            })
            actionManager.addOrUpdate(missableAction)

            const result =
                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor,
                    targets: [target, armoredTarget],
                    action: { id: missableAction.id },
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    rollGenerator,
                })

            const targetResult = result.targetResults.get(
                SquaddieIdConverterService.squaddieIdToKey(target)
            )
            const armoredTargetResult = result.targetResults.get(
                SquaddieIdConverterService.squaddieIdToKey(armoredTarget)
            )
            expect(targetResult?.degreeOfSuccess).toBe(DegreeOfSuccess.SUCCESS)
            expect(getNetDamageTo(target, targetResult)).toBe(2)
            expect(armoredTargetResult?.degreeOfSuccess).toBe(
                DegreeOfSuccess.FAILURE
            )
            expect(
                getNetDamageTo(armoredTarget, armoredTargetResult)
            ).toBeUndefined()
        })

        describe("when howToDetermineDegreeOfSuccess is AUTOMATIC_SUCCESS", () => {
            let noRollAction: SquaddieAction

            beforeEach(() => {
                noRollAction = SquaddieActionService.new({
                    id: "no-roll-action",
                    howToDetermineDegreeOfSuccess:
                        HowToDetermineDegreeOfSuccess.AUTOMATIC_SUCCESS,
                    degreesOfSuccess: [DegreeOfSuccess.SUCCESS],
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
                actionManager.addOrUpdate(noRollAction)
            })

            it("returns undefined for actorRoll", () => {
                rollGenerator = new RollGenerator([4, 5])

                const result =
                    SquaddieActionResultCalculator.calculateActionResultsWithRolls(
                        {
                            actor,
                            targets: [target],
                            action: { id: noRollAction.id },
                            managers: {
                                inBattleSquaddieManager,
                                squaddieActionManager: actionManager,
                            },
                            rollGenerator,
                        }
                    )

                expect(result.actorRoll).toBeUndefined()
            })

            it("assigns SUCCESS to all targets", () => {
                rollGenerator = new RollGenerator([4, 5])

                const result =
                    SquaddieActionResultCalculator.calculateActionResultsWithRolls(
                        {
                            actor,
                            targets: [target],
                            action: { id: noRollAction.id },
                            managers: {
                                inBattleSquaddieManager,
                                squaddieActionManager: actionManager,
                            },
                            rollGenerator,
                        }
                    )

                const targetKey =
                    SquaddieIdConverterService.squaddieIdToKey(target)
                expect(
                    result.targetResults.get(targetKey)?.degreeOfSuccess
                ).toBe(DegreeOfSuccess.SUCCESS)
            })

            it("still deals the action's damage to the target", () => {
                rollGenerator = new RollGenerator([4, 5])

                const result =
                    SquaddieActionResultCalculator.calculateActionResultsWithRolls(
                        {
                            actor,
                            targets: [target],
                            action: { id: noRollAction.id },
                            managers: {
                                inBattleSquaddieManager,
                                squaddieActionManager: actionManager,
                            },
                            rollGenerator,
                        }
                    )

                const targetKey =
                    SquaddieIdConverterService.squaddieIdToKey(target)
                const targetResult = result.targetResults.get(targetKey)
                expect(getNetDamageTo(target, targetResult)).toBe(2)
            })

            it("does not consume the roll generator", () => {
                rollGenerator = new RollGenerator([4, 5])

                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor,
                    targets: [target],
                    action: { id: noRollAction.id },
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    rollGenerator,
                })

                const nextRoll = rollGenerator.roll(2)
                expect(nextRoll).toEqual([4, 5])
            })
        })

        describe("when howToDetermineDegreeOfSuccess is TARGETS_ROLL_TO_RESIST", () => {
            let targetRollsAction: SquaddieAction

            beforeEach(() => {
                targetRollsAction = SquaddieActionService.new({
                    id: "target-rolls-action",
                    proficiency: ProficiencyType.SKILL_SOUL,
                    howToDetermineDegreeOfSuccess:
                        HowToDetermineDegreeOfSuccess.TARGETS_ROLL_TO_RESIST,
                    degreesOfSuccess: [
                        DegreeOfSuccess.CRITICAL,
                        DegreeOfSuccess.SUCCESS,
                        DegreeOfSuccess.FAILURE,
                        DegreeOfSuccess.BOTCH,
                    ],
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
                actionManager.addOrUpdate(targetRollsAction)
            })

            it("returns undefined for actorRoll", () => {
                rollGenerator = new RollGenerator([3, 4])

                const result =
                    SquaddieActionResultCalculator.calculateActionResultsWithRolls(
                        {
                            actor,
                            targets: [target],
                            action: { id: targetRollsAction.id },
                            managers: {
                                inBattleSquaddieManager,
                                squaddieActionManager: actionManager,
                            },
                            rollGenerator,
                        }
                    )

                expect(result.actorRoll).toBeUndefined()
            })

            it("stores the target's roll on the target result", () => {
                rollGenerator = new RollGenerator([3, 4])

                const result =
                    SquaddieActionResultCalculator.calculateActionResultsWithRolls(
                        {
                            actor,
                            targets: [target],
                            action: { id: targetRollsAction.id },
                            managers: {
                                inBattleSquaddieManager,
                                squaddieActionManager: actionManager,
                            },
                            rollGenerator,
                        }
                    )

                const targetKey =
                    SquaddieIdConverterService.squaddieIdToKey(target)
                expect(result.targetResults.get(targetKey)?.targetRoll).toEqual(
                    [3, 4]
                )
            })

            it("assigns SUCCESS when roll equals target number (degreeValue = 0)", () => {
                rollGenerator = new RollGenerator([3, 3])

                const result =
                    SquaddieActionResultCalculator.calculateActionResultsWithRolls(
                        {
                            actor,
                            targets: [target],
                            action: { id: targetRollsAction.id },
                            managers: {
                                inBattleSquaddieManager,
                                squaddieActionManager: actionManager,
                            },
                            rollGenerator,
                        }
                    )

                const targetKey =
                    SquaddieIdConverterService.squaddieIdToKey(target)
                expect(
                    result.targetResults.get(targetKey)?.degreeOfSuccess
                ).toBe(DegreeOfSuccess.SUCCESS)
            })

            it("assigns FAILURE when roll is below target number (degreeValue < 0)", () => {
                rollGenerator = new RollGenerator([2, 2])

                const result =
                    SquaddieActionResultCalculator.calculateActionResultsWithRolls(
                        {
                            actor,
                            targets: [target],
                            action: { id: targetRollsAction.id },
                            managers: {
                                inBattleSquaddieManager,
                                squaddieActionManager: actionManager,
                            },
                            rollGenerator,
                        }
                    )

                const targetKey =
                    SquaddieIdConverterService.squaddieIdToKey(target)
                expect(
                    result.targetResults.get(targetKey)?.degreeOfSuccess
                ).toBe(DegreeOfSuccess.FAILURE)
            })

            it("assigns CRITICAL when degreeValue >= 6", () => {
                rollGenerator = new RollGenerator([6, 6])

                const result =
                    SquaddieActionResultCalculator.calculateActionResultsWithRolls(
                        {
                            actor,
                            targets: [target],
                            action: { id: targetRollsAction.id },
                            managers: {
                                inBattleSquaddieManager,
                                squaddieActionManager: actionManager,
                            },
                            rollGenerator,
                        }
                    )

                const targetKey =
                    SquaddieIdConverterService.squaddieIdToKey(target)
                expect(
                    result.targetResults.get(targetKey)?.degreeOfSuccess
                ).toBe(DegreeOfSuccess.CRITICAL)
            })

            it("downgrades to BOTCH on min roll (1,1)", () => {
                rollGenerator = new RollGenerator([1, 1])

                const result =
                    SquaddieActionResultCalculator.calculateActionResultsWithRolls(
                        {
                            actor,
                            targets: [target],
                            action: { id: targetRollsAction.id },
                            managers: {
                                inBattleSquaddieManager,
                                squaddieActionManager: actionManager,
                            },
                            rollGenerator,
                        }
                    )

                const targetKey =
                    SquaddieIdConverterService.squaddieIdToKey(target)
                expect(
                    result.targetResults.get(targetKey)?.degreeOfSuccess
                ).toBe(DegreeOfSuccess.BOTCH)
            })

            it("two targets each receive their own independent roll and targetRoll", () => {
                rollGenerator = new RollGenerator([3, 4, 2, 5])

                const target2Squaddie = OutOfBattleSquaddieService.new({
                    id: "target-2",
                    actionIds: [],
                    attributeSheetId: "soldier",
                    affiliation: SquaddieAffiliation.ENEMY,
                })
                outOfBattleSquaddieManager.addOrUpdateSquaddie(target2Squaddie)
                const { inBattleSquaddieId: target2Id } =
                    inBattleSquaddieManager.createNewSquaddie({
                        outOfBattleSquaddieId: "target-2",
                    })
                const target2 = {
                    inBattleSquaddieId: target2Id,
                    outOfBattleSquaddieId: "target-2",
                }

                const result =
                    SquaddieActionResultCalculator.calculateActionResultsWithRolls(
                        {
                            actor,
                            targets: [target, target2],
                            action: { id: targetRollsAction.id },
                            managers: {
                                inBattleSquaddieManager,
                                squaddieActionManager: actionManager,
                            },
                            rollGenerator,
                        }
                    )

                const targetKey =
                    SquaddieIdConverterService.squaddieIdToKey(target)
                const target2Key =
                    SquaddieIdConverterService.squaddieIdToKey(target2)
                expect(result.targetResults.get(targetKey)?.targetRoll).toEqual(
                    [3, 4]
                )
                expect(
                    result.targetResults.get(target2Key)?.targetRoll
                ).toEqual([2, 5])
            })

            it("actor spends action points only once even when hitting multiple targets", () => {
                const twoApTargetRollsAction = SquaddieActionService.new({
                    id: "two-ap-target-rolls-action",
                    proficiency: ProficiencyType.SKILL_SOUL,
                    howToDetermineDegreeOfSuccess:
                        HowToDetermineDegreeOfSuccess.TARGETS_ROLL_TO_RESIST,
                    degreesOfSuccess: [
                        DegreeOfSuccess.SUCCESS,
                        DegreeOfSuccess.FAILURE,
                    ],
                    effectOnActor: {
                        [DegreeOfSuccess.SUCCESS]: {
                            actionPoints: { spent: 2 },
                        },
                    },
                    effectOnTarget: {
                        [DegreeOfSuccess.SUCCESS]: {},
                        [DegreeOfSuccess.FAILURE]: {},
                    },
                })
                actionManager.addOrUpdate(twoApTargetRollsAction)

                const target2Squaddie = OutOfBattleSquaddieService.new({
                    id: "target-2-for-ap-test",
                    actionIds: [],
                    attributeSheetId: "soldier",
                    affiliation: SquaddieAffiliation.ENEMY,
                })
                outOfBattleSquaddieManager.addOrUpdateSquaddie(target2Squaddie)
                const { inBattleSquaddieId: target2Id } =
                    inBattleSquaddieManager.createNewSquaddie({
                        outOfBattleSquaddieId: "target-2-for-ap-test",
                    })
                const target2 = {
                    inBattleSquaddieId: target2Id,
                    outOfBattleSquaddieId: "target-2-for-ap-test",
                }

                rollGenerator = new RollGenerator([3, 3, 3, 3])

                const result =
                    SquaddieActionResultCalculator.calculateActionResultsWithRolls(
                        {
                            actor,
                            targets: [target, target2],
                            action: { id: twoApTargetRollsAction.id },
                            managers: {
                                inBattleSquaddieManager,
                                squaddieActionManager: actionManager,
                            },
                            rollGenerator,
                        }
                    )

                for (const [, targetResult] of result.targetResults) {
                    ApplySquaddieChangeService.applyChangesToSquaddies({
                        inBattleSquaddieManager,
                        squaddieChanges: targetResult.squaddieChanges,
                    })
                }

                expect(
                    inBattleSquaddieManager.getActionPoints(actor).current
                ).toBe(1)
            })

            it("redistributes unsupported CRITICAL to SUCCESS when action lacks CRITICAL", () => {
                const nosCriticalAction = SquaddieActionService.new({
                    id: "no-critical-action",
                    proficiency: ProficiencyType.SKILL_SOUL,
                    howToDetermineDegreeOfSuccess:
                        HowToDetermineDegreeOfSuccess.TARGETS_ROLL_TO_RESIST,
                    degreesOfSuccess: [
                        DegreeOfSuccess.SUCCESS,
                        DegreeOfSuccess.FAILURE,
                    ],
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
                actionManager.addOrUpdate(nosCriticalAction)

                rollGenerator = new RollGenerator([6, 6])

                const result =
                    SquaddieActionResultCalculator.calculateActionResultsWithRolls(
                        {
                            actor,
                            targets: [target],
                            action: { id: nosCriticalAction.id },
                            managers: {
                                inBattleSquaddieManager,
                                squaddieActionManager: actionManager,
                            },
                            rollGenerator,
                        }
                    )

                const targetKey =
                    SquaddieIdConverterService.squaddieIdToKey(target)
                expect(
                    result.targetResults.get(targetKey)?.degreeOfSuccess
                ).toBe(DegreeOfSuccess.SUCCESS)
            })
        })
    })

    describe("serializeForecastedActionResult", () => {
        it("converts ForecastedActionResult to serializable format", () => {
            const forecastedResult = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
                degreeOfSuccess: DegreeOfSuccess.SUCCESS,
                chanceOutOf36: 21,
                squaddieChanges: [
                    {
                        battleSquaddieId: {
                            inBattleSquaddieId: 1,
                            outOfBattleSquaddieId: "squaddie-1",
                        },
                        damage: {
                            net: 2,
                            raw: 3,
                            absorbed: 1,
                            willKo: false,
                            type: undefined,
                        },
                    },
                ],
            }

            const serialized =
                SquaddieActionResultCalculator.serializeForecastedActionResult(
                    forecastedResult
                )

            expect(serialized.battleSquaddieId).toEqual({
                inBattleSquaddieId: 1,
                outOfBattleSquaddieId: "squaddie-1",
            })
            expect(serialized.degreeOfSuccess).toBe(DegreeOfSuccess.SUCCESS)
            expect(serialized.chanceOutOf36).toBe(21)
            expect(serialized.squaddieChanges.length).toBe(1)
            expect(serialized.squaddieChanges[0].damage?.net).toBe(2)
        })

        it("converts array of results with serialize", () => {
            const forecastedResults = [
                {
                    battleSquaddieId: {
                        inBattleSquaddieId: 1,
                        outOfBattleSquaddieId: "squaddie-1",
                    },
                    degreeOfSuccess: DegreeOfSuccess.SUCCESS,
                    chanceOutOf36: 21,
                    squaddieChanges: [
                        {
                            battleSquaddieId: {
                                inBattleSquaddieId: 1,
                                outOfBattleSquaddieId: "squaddie-1",
                            },
                        },
                    ],
                },
                {
                    battleSquaddieId: {
                        inBattleSquaddieId: 1,
                        outOfBattleSquaddieId: "squaddie-1",
                    },
                    degreeOfSuccess: DegreeOfSuccess.CRITICAL,
                    chanceOutOf36: 6,
                    squaddieChanges: [
                        {
                            battleSquaddieId: {
                                inBattleSquaddieId: 1,
                                outOfBattleSquaddieId: "squaddie-1",
                            },
                        },
                    ],
                },
            ]

            const serialized =
                SquaddieActionResultCalculator.deserializeSerializedForecastedActionResult(
                    forecastedResults
                )

            expect(serialized.length).toBe(2)
            expect(serialized[0].degreeOfSuccess).toBe(DegreeOfSuccess.SUCCESS)
            expect(serialized[1].degreeOfSuccess).toBe(DegreeOfSuccess.CRITICAL)
        })

        it("serializes result with no Maps to a plain JSON object", () => {
            const forecastedResult = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
                degreeOfSuccess: DegreeOfSuccess.SUCCESS,
                chanceOutOf36: 21,
                squaddieChanges: [
                    {
                        battleSquaddieId: {
                            inBattleSquaddieId: 1,
                            outOfBattleSquaddieId: "squaddie-1",
                        },
                        healing: { net: 3, raw: 5 },
                    },
                ],
            }

            const serialized =
                SquaddieActionResultCalculator.serializeForecastedActionResult(
                    forecastedResult
                )

            const jsonString = JSON.stringify(serialized)
            const parsed = JSON.parse(jsonString)

            expect(parsed.battleSquaddieId).toEqual(
                forecastedResult.battleSquaddieId
            )
            expect(parsed.squaddieChanges[0].healing.net).toBe(3)
        })
    })

    describe("resolves actor degree to next available when effectOnActor has no entry for the rolled degree", () => {
        let inBattleSquaddieManager: InBattleSquaddieManager
        let outOfBattleSquaddieManager: OutOfBattleSquaddieManager
        let actionManager: SquaddieActionManager
        let actor: { inBattleSquaddieId: number; outOfBattleSquaddieId: string }
        let target: {
            inBattleSquaddieId: number
            outOfBattleSquaddieId: string
        }

        beforeEach(() => {
            const outOfBattleSquaddieManagerResult =
                OutOfBattleSquaddieTestSetup.createManagerWithTestAttributeSheet(
                    {
                        sheetId: "soldier",
                        attributeSheetOptions: {
                            distancePerAction: 2,
                            maxHitPoints: 5,
                            attributeScores: {
                                [AttributeScore.BODY]: 5,
                                [AttributeScore.MIND]: 7,
                                [AttributeScore.SOUL]: 3,
                            },
                            proficiencyLevels: {},
                            rank: 1,
                        },
                    }
                )
            outOfBattleSquaddieManager =
                outOfBattleSquaddieManagerResult.manager

            const actorSquaddie = OutOfBattleSquaddieService.new({
                id: "actor",
                actionIds: [],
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

            actionManager = new SquaddieActionManager(
                SquaddieActionCollectionService.new()
            )
        })

        it("FAILURE with no FAILURE effectOnActor falls back to SUCCESS — actor spends AP, target takes no damage", () => {
            const attackAction = SquaddieActionService.new({
                id: "attack-action",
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
            actionManager.addOrUpdate(attackAction)

            const results = SquaddieActionResultCalculator.calculateResult({
                actor,
                targets: [target],
                action: { id: attackAction.id },
                managers: {
                    inBattleSquaddieManager,
                    squaddieActionManager: actionManager,
                },
                degreeOfSuccess: DegreeOfSuccess.FAILURE,
            })

            const actorResult = results.find((r) =>
                BattleSquaddieIdService.isSameSquaddie(
                    r.battleSquaddieId,
                    actor
                )
            )
            expect(actorResult?.actionPoints?.spent).toBe(1)

            const targetResult = results.find((r) =>
                BattleSquaddieIdService.isSameSquaddie(
                    r.battleSquaddieId,
                    target
                )
            )
            expect(targetResult).toBeUndefined()
        })

        it("CRITICAL with no CRITICAL effectOnActor falls back to SUCCESS", () => {
            const attackAction = SquaddieActionService.new({
                id: "crit-action",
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
            actionManager.addOrUpdate(attackAction)

            const results = SquaddieActionResultCalculator.calculateResult({
                actor,
                targets: [target],
                action: { id: attackAction.id },
                managers: {
                    inBattleSquaddieManager,
                    squaddieActionManager: actionManager,
                },
                degreeOfSuccess: DegreeOfSuccess.CRITICAL,
            })

            const actorResult = results.find((r) =>
                BattleSquaddieIdService.isSameSquaddie(
                    r.battleSquaddieId,
                    actor
                )
            )
            expect(actorResult?.actionPoints?.spent).toBe(1)

            const targetResult = results.find((r) =>
                BattleSquaddieIdService.isSameSquaddie(
                    r.battleSquaddieId,
                    target
                )
            )
            expect(targetResult).toBeUndefined()
        })

        it("BOTCH with FAILURE effectOnActor available falls back to FAILURE", () => {
            const attackAction = SquaddieActionService.new({
                id: "botch-action",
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
                    [DegreeOfSuccess.FAILURE]: {
                        actionPoints: { spent: 2 },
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
            actionManager.addOrUpdate(attackAction)

            const results = SquaddieActionResultCalculator.calculateResult({
                actor,
                targets: [target],
                action: { id: attackAction.id },
                managers: {
                    inBattleSquaddieManager,
                    squaddieActionManager: actionManager,
                },
                degreeOfSuccess: DegreeOfSuccess.BOTCH,
            })

            const actorResult = results.find((r) =>
                BattleSquaddieIdService.isSameSquaddie(
                    r.battleSquaddieId,
                    actor
                )
            )
            expect(actorResult?.actionPoints?.spent).toBe(2)

            const targetResult = results.find((r) =>
                BattleSquaddieIdService.isSameSquaddie(
                    r.battleSquaddieId,
                    target
                )
            )
            expect(targetResult).toBeUndefined()
        })

        it("BOTCH with no FAILURE effectOnActor falls back to SUCCESS", () => {
            const attackAction = SquaddieActionService.new({
                id: "botch-to-success-action",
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
            actionManager.addOrUpdate(attackAction)

            const results = SquaddieActionResultCalculator.calculateResult({
                actor,
                targets: [target],
                action: { id: attackAction.id },
                managers: {
                    inBattleSquaddieManager,
                    squaddieActionManager: actionManager,
                },
                degreeOfSuccess: DegreeOfSuccess.BOTCH,
            })

            const actorResult = results.find((r) =>
                BattleSquaddieIdService.isSameSquaddie(
                    r.battleSquaddieId,
                    actor
                )
            )
            expect(actorResult?.actionPoints?.spent).toBe(1)

            const targetResult = results.find((r) =>
                BattleSquaddieIdService.isSameSquaddie(
                    r.battleSquaddieId,
                    target
                )
            )
            expect(targetResult).toBeUndefined()
        })

        it("FAILURE with matching FAILURE effectOnActor uses FAILURE directly", () => {
            const attackAction = SquaddieActionService.new({
                id: "failure-action",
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
                    [DegreeOfSuccess.FAILURE]: {
                        actionPoints: { spent: 2 },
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
                    [DegreeOfSuccess.FAILURE]: {
                        damage: {
                            raw: 1,
                            targetProficiency: ProficiencyType.ARMOR,
                            attributeScoreType: AttributeScore.BODY,
                        },
                    },
                },
            })
            actionManager.addOrUpdate(attackAction)

            const results = SquaddieActionResultCalculator.calculateResult({
                actor,
                targets: [target],
                action: { id: attackAction.id },
                managers: {
                    inBattleSquaddieManager,
                    squaddieActionManager: actionManager,
                },
                degreeOfSuccess: DegreeOfSuccess.FAILURE,
            })

            const actorResult = results.find((r) =>
                BattleSquaddieIdService.isSameSquaddie(
                    r.battleSquaddieId,
                    actor
                )
            )
            expect(actorResult?.actionPoints?.spent).toBe(2)

            const targetResult = results.find((r) =>
                BattleSquaddieIdService.isSameSquaddie(
                    r.battleSquaddieId,
                    target
                )
            )
            expect(targetResult).toBeDefined()
        })
    })

    describe("Multiple Attack Penalty (MAP) in calculateActionResultsWithRolls", () => {
        let inBattleSquaddieManager: InBattleSquaddieManager
        let outOfBattleSquaddieManager: OutOfBattleSquaddieManager
        let actionManager: SquaddieActionManager
        let actor: { inBattleSquaddieId: number; outOfBattleSquaddieId: string }
        let target: {
            inBattleSquaddieId: number
            outOfBattleSquaddieId: string
        }
        let weaponAction: SquaddieAction
        let nonWeaponAction: SquaddieAction

        beforeEach(() => {
            const outOfBattleSquaddieManagerResult =
                OutOfBattleSquaddieTestSetup.createManagerWithTestAttributeSheet(
                    {
                        sheetId: "fighter",
                        attributeSheetOptions: {
                            distancePerAction: 2,
                            maxHitPoints: 10,
                            rank: 6,
                        },
                    }
                )
            outOfBattleSquaddieManager =
                outOfBattleSquaddieManagerResult.manager

            outOfBattleSquaddieManager.addOrUpdateSquaddie(
                OutOfBattleSquaddieService.new({
                    id: "actor",
                    actionIds: [],
                    attributeSheetId: "fighter",
                    affiliation: SquaddieAffiliation.PLAYER,
                })
            )
            outOfBattleSquaddieManager.addOrUpdateSquaddie(
                OutOfBattleSquaddieService.new({
                    id: "target",
                    actionIds: [],
                    attributeSheetId: "fighter",
                    affiliation: SquaddieAffiliation.ENEMY,
                })
            )

            inBattleSquaddieManager = new InBattleSquaddieManager(
                InBattleSquaddieCollectionService.new(),
                outOfBattleSquaddieManager
            )
            const actorCreated = inBattleSquaddieManager.createNewSquaddie({
                outOfBattleSquaddieId: "actor",
            })
            actor = {
                inBattleSquaddieId: actorCreated.inBattleSquaddieId,
                outOfBattleSquaddieId: "actor",
            }
            const targetCreated = inBattleSquaddieManager.createNewSquaddie({
                outOfBattleSquaddieId: "target",
            })
            target = {
                inBattleSquaddieId: targetCreated.inBattleSquaddieId,
                outOfBattleSquaddieId: "target",
            }

            actionManager = new SquaddieActionManager(
                SquaddieActionCollectionService.new()
            )

            weaponAction = SquaddieActionService.new({
                id: "weapon-attack",
                proficiency: ProficiencyType.WEAPON_MARTIAL,
                effectOnActor: {
                    [DegreeOfSuccess.SUCCESS]: { actionPoints: { spent: 1 } },
                },
                effectOnTarget: {
                    [DegreeOfSuccess.CRITICAL]: {
                        damage: {
                            raw: 4,
                            targetProficiency: ProficiencyType.ARMOR,
                        },
                    },
                    [DegreeOfSuccess.SUCCESS]: {
                        damage: {
                            raw: 2,
                            targetProficiency: ProficiencyType.ARMOR,
                        },
                    },
                    [DegreeOfSuccess.FAILURE]: {},
                    [DegreeOfSuccess.BOTCH]: {},
                },
            })
            actionManager.addOrUpdate(weaponAction)

            nonWeaponAction = SquaddieActionService.new({
                id: "non-weapon",
                proficiency: ProficiencyType.SKILL_BODY,
                effectOnActor: {
                    [DegreeOfSuccess.SUCCESS]: { actionPoints: { spent: 1 } },
                },
                effectOnTarget: {
                    [DegreeOfSuccess.SUCCESS]: {
                        damage: {
                            raw: 1,
                            targetProficiency: ProficiencyType.DEFEND_BODY,
                        },
                    },
                },
            })
            actionManager.addOrUpdate(nonWeaponAction)
        })

        it("first attack (count 0) has no MAP penalty", () => {
            const rollGenerator = new RollGenerator([3, 4])
            const targetKey = SquaddieIdConverterService.squaddieIdToKey(target)

            const result =
                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor,
                    targets: [target],
                    action: { id: weaponAction.id },
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    rollGenerator,
                })

            expect(result.targetResults.get(targetKey)?.degreeOfSuccess).toBe(
                DegreeOfSuccess.SUCCESS
            )
        })

        it("second attack (count 1) has MAP -3 penalty applied", () => {
            inBattleSquaddieManager.incrementAttackContributionThisTurn({
                battleSquaddieId: actor,
                amount: 1,
            })

            const rollGenerator = new RollGenerator([3, 4])
            const targetKey = SquaddieIdConverterService.squaddieIdToKey(target)

            const result =
                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor,
                    targets: [target],
                    action: { id: weaponAction.id },
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    rollGenerator,
                })

            expect(result.targetResults.get(targetKey)?.degreeOfSuccess).toBe(
                DegreeOfSuccess.FAILURE
            )
        })

        it("third attack (count 2) has MAP -6 penalty applied", () => {
            inBattleSquaddieManager.incrementAttackContributionThisTurn({
                battleSquaddieId: actor,
                amount: 2,
            })

            const rollGenerator = new RollGenerator([5, 6])
            const targetKey = SquaddieIdConverterService.squaddieIdToKey(target)

            const result =
                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor,
                    targets: [target],
                    action: { id: weaponAction.id },
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    rollGenerator,
                })

            expect(result.targetResults.get(targetKey)?.degreeOfSuccess).toBe(
                DegreeOfSuccess.FAILURE
            )
        })

        it("non-weapon action does not receive MAP penalty even with high attackContributionThisTurn", () => {
            inBattleSquaddieManager.incrementAttackContributionThisTurn({
                battleSquaddieId: actor,
                amount: 5,
            })

            const rollGenerator = new RollGenerator([3, 4])
            const targetKey = SquaddieIdConverterService.squaddieIdToKey(target)

            const result =
                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor,
                    targets: [target],
                    action: { id: nonWeaponAction.id },
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    rollGenerator,
                })

            expect(result.targetResults.get(targetKey)?.degreeOfSuccess).toBe(
                DegreeOfSuccess.SUCCESS
            )
        })
    })
})
