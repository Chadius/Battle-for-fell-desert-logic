import { beforeEach, describe, expect, it } from "vitest"
import {
    type SquaddieAction,
    SquaddieActionService,
} from "../../squaddieAction.js"
import { SquaddieActionManager } from "../../squaddieActionManager.js"
import { type OutOfBattleSquaddieAttributeSheet } from "../../../squaddie/outOfBattle/outOfBattleSquaddieAttributeSheet.js"
import {
    type OutOfBattleSquaddie,
    OutOfBattleSquaddieService,
} from "../../../squaddie/outOfBattle/outOfBattleSquaddie.js"
import { InBattleSquaddieManager } from "../../../squaddie/inBattle/inBattleSquaddieManager.js"
import {
    type InBattleSquaddieCollection,
    InBattleSquaddieCollectionService,
} from "../../../squaddie/inBattle/inBattleSquaddieCollection.js"
import { DegreeOfSuccess } from "../../../degreesOfSuccess/degreeOfSuccess.js"
import { AttributeScore } from "../../../proficiency/attributeScore.js"
import {
    ProficiencyLevel,
    ProficiencyType,
} from "../../../proficiency/proficiencyLevel.js"
import { SquaddieActionCollectionService } from "../../squaddieActionCollection.js"
import { ActionRange } from "../../actionRange.js"
import { CoordinateGeneratorShape } from "../../../coordinateMap/shape.js"
import {
    SquaddieConditionDecaysAt,
    SquaddieConditionService,
    SquaddieConditionSource,
    SquaddieConditionType,
} from "../../../proficiency/squaddieCondition.js"
import { ApplySquaddieChangeService } from "../../apply/applySquaddieChangeService"
import type { SquaddieChange } from "../../calculate/result/squaddieChange.js"
import { SquaddieActionResultCalculator } from "../../calculate/result/squaddieActionResultCalculator.js"
import { SquaddieAffiliation } from "../../../affiliation/affiliation.js"
import { OutOfBattleSquaddieTestSetup } from "../../../testUtils/outOfBattleSquaddieTestSetup.js"
import { OutOfBattleSquaddieManager } from "../../../squaddie/outOfBattle/outOfBattleSquaddieManager.js"

describe("Squaddie Actions on a friend", () => {
    let healingHerbAction: SquaddieAction
    let magicalBarrierAction: SquaddieAction
    let actionManager: SquaddieActionManager

    let soldierAttributeSheet: OutOfBattleSquaddieAttributeSheet

    let actorOutOfBattleSquaddie: OutOfBattleSquaddie
    let actorOutOfBattleSquaddieId: string
    let actorInBattleSquaddieId: number

    let targetOutOfBattleSquaddie: OutOfBattleSquaddie
    let targetOutOfBattleSquaddieId: string
    let targetInBattleSquaddieId: number

    let outOfBattleSquaddieManager: OutOfBattleSquaddieManager
    let inBattleSquaddieManager: InBattleSquaddieManager
    let inBattleSquaddieCollection: InBattleSquaddieCollection

    const calculateHealingTargetResults = (): SquaddieChange[] => {
        return SquaddieActionResultCalculator.calculateResult({
            degreeOfSuccess: DegreeOfSuccess.SUCCESS,
            managers: {
                inBattleSquaddieManager,
                squaddieActionManager: actionManager,
            },
            actor: {
                inBattleSquaddieId: actorInBattleSquaddieId,
                outOfBattleSquaddieId: actorOutOfBattleSquaddieId,
            },
            targets: [
                {
                    inBattleSquaddieId: targetInBattleSquaddieId,
                    outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
                },
            ],
            action: {
                id: healingHerbAction.id,
            },
        })
    }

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
        soldierAttributeSheet = outOfBattleSquaddieManagerResult.attributeSheet

        actorOutOfBattleSquaddieId = "soldier"
        actorOutOfBattleSquaddie = OutOfBattleSquaddieService.new({
            id: actorOutOfBattleSquaddieId,
            actionIds: ["longsword"],
            attributeSheetId: "soldier",
            affiliation: SquaddieAffiliation.PLAYER,
        })
        outOfBattleSquaddieManager.addOrUpdateSquaddie(actorOutOfBattleSquaddie)

        targetOutOfBattleSquaddieId = "enemy-soldier"
        targetOutOfBattleSquaddie = OutOfBattleSquaddieService.new({
            id: targetOutOfBattleSquaddieId,
            actionIds: ["longsword"],
            attributeSheetId: "soldier",
            affiliation: SquaddieAffiliation.ALLY,
        })
        outOfBattleSquaddieManager.addOrUpdateSquaddie(
            targetOutOfBattleSquaddie
        )

        inBattleSquaddieCollection = InBattleSquaddieCollectionService.new()
        inBattleSquaddieManager = new InBattleSquaddieManager(
            inBattleSquaddieCollection,
            outOfBattleSquaddieManager
        )
        ;({ inBattleSquaddieId: actorInBattleSquaddieId } =
            inBattleSquaddieManager.createNewSquaddie({
                outOfBattleSquaddieId: actorOutOfBattleSquaddieId,
            }))
        ;({ inBattleSquaddieId: targetInBattleSquaddieId } =
            inBattleSquaddieManager.createNewSquaddie({
                outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
            }))

        actionManager = new SquaddieActionManager(
            SquaddieActionCollectionService.new()
        )
        healingHerbAction = SquaddieActionService.new({
            id: "healingHerb",
            proficiency: ProficiencyType.SKILL_BODY,
            targeting: {
                range: ActionRange.MELEE,
                shape: CoordinateGeneratorShape.BLOOM,
                affiliationRelationship: {
                    self: true,
                    friend: false,
                    foe: true,
                },
            },
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {
                    actionPoints: {
                        spent: 1,
                    },
                },
            },
            effectOnTarget: {
                [DegreeOfSuccess.SUCCESS]: {
                    healing: {
                        raw: 3,
                    },
                },
            },
        })
        actionManager.addOrUpdate(healingHerbAction)

        magicalBarrierAction = SquaddieActionService.new({
            id: "magicalBarrier",
            proficiency: ProficiencyType.SKILL_MIND,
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
                    actionPoints: {
                        spent: 1,
                    },
                },
            },
            effectOnTarget: {
                [DegreeOfSuccess.SUCCESS]: {
                    conditions: {
                        add: [
                            SquaddieConditionService.new({
                                type: SquaddieConditionType.ABSORB,
                                amount: { amount: 1 },
                                duration: {
                                    duration: 1,
                                    decaysAt:
                                        SquaddieConditionDecaysAt.TURN_END,
                                },
                                source: SquaddieConditionSource.PHYSICAL,
                            }),
                        ],
                    },
                },
            },
        })
        actionManager.addOrUpdate(magicalBarrierAction)
        calculateHealingTargetResults()
    })

    it("will calculate 0 healing if the target is at full HP", () => {
        expect(calculateHealingTargetResults()[1]).toEqual(
            expect.objectContaining({
                battleSquaddieId: {
                    inBattleSquaddieId: targetInBattleSquaddieId,
                    outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
                },
                healing: expect.objectContaining({
                    net: 0,
                    raw: healingHerbAction.effectOnTarget![
                        DegreeOfSuccess.SUCCESS
                    ].healing!.raw,
                }),
            })
        )
    })

    it("will calculate healing the target up to full HP", () => {
        inBattleSquaddieManager.dealDamageToSquaddie({
            battleSquaddieId: {
                inBattleSquaddieId: targetInBattleSquaddieId,
                outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
            },
            damage: {
                amount: 2,
                type: AttributeScore.BODY,
            },
        })

        expect(calculateHealingTargetResults()[1]).toEqual(
            expect.objectContaining({
                battleSquaddieId: {
                    inBattleSquaddieId: targetInBattleSquaddieId,
                    outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
                },
                healing: expect.objectContaining({
                    net: 2,
                    raw: healingHerbAction.effectOnTarget![
                        DegreeOfSuccess.SUCCESS
                    ].healing!.raw,
                }),
            })
        )
    })

    it("can apply the healing to the target", () => {
        inBattleSquaddieManager.dealDamageToSquaddie({
            battleSquaddieId: {
                inBattleSquaddieId: targetInBattleSquaddieId,
                outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
            },
            damage: {
                amount: 4,
                type: AttributeScore.BODY,
            },
        })

        ApplySquaddieChangeService.applyChangesToSquaddies({
            inBattleSquaddieManager,
            squaddieChanges: calculateHealingTargetResults(),
        })

        expect(
            inBattleSquaddieManager.getHitPoints({
                inBattleSquaddieId: targetInBattleSquaddieId,
                outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
            })
        ).toEqual(
            expect.objectContaining({
                current:
                    soldierAttributeSheet.maxHitPoints -
                    4 +
                    healingHerbAction.effectOnTarget![DegreeOfSuccess.SUCCESS]
                        .healing!.raw,
                max: soldierAttributeSheet.maxHitPoints,
            })
        )
    })

    describe("adding conditions", () => {
        it("knows when a condition is added to a teammate", () => {
            const initialMagicalBarrierResult =
                SquaddieActionResultCalculator.calculateResult({
                    degreeOfSuccess: DegreeOfSuccess.SUCCESS,
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    actor: {
                        inBattleSquaddieId: actorInBattleSquaddieId,
                        outOfBattleSquaddieId: actorOutOfBattleSquaddieId,
                    },
                    targets: [
                        {
                            inBattleSquaddieId: targetInBattleSquaddieId,
                            outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
                        },
                    ],
                    action: {
                        id: magicalBarrierAction.id,
                    },
                })

            expect(initialMagicalBarrierResult[1]!.conditionsAdded![0]).toEqual(
                SquaddieConditionService.new({
                    amount: { amount: 1 },
                    type: SquaddieConditionType.ABSORB,
                    duration: {
                        duration: 1,
                        decaysAt: SquaddieConditionDecaysAt.TURN_END,
                    },
                    source: SquaddieConditionSource.PHYSICAL,
                })
            )
            ApplySquaddieChangeService.applyChangesToSquaddies({
                inBattleSquaddieManager,
                squaddieChanges: initialMagicalBarrierResult,
            })

            const reapplyMagicalBarrierResult =
                SquaddieActionResultCalculator.calculateResult({
                    degreeOfSuccess: DegreeOfSuccess.SUCCESS,
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    actor: {
                        inBattleSquaddieId: actorInBattleSquaddieId,
                        outOfBattleSquaddieId: actorOutOfBattleSquaddieId,
                    },
                    targets: [
                        {
                            inBattleSquaddieId: targetInBattleSquaddieId,
                            outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
                        },
                    ],
                    action: {
                        id: magicalBarrierAction.id,
                    },
                })
            expect(
                reapplyMagicalBarrierResult[1]!.conditionsAdded!
            ).toHaveLength(0)
        })
    })

    it("can use treat to remove conditions", () => {
        inBattleSquaddieManager.addConditionsToSquaddie({
            battleSquaddieId: {
                inBattleSquaddieId: targetInBattleSquaddieId,
                outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
            },
            conditions: [
                SquaddieConditionService.new({
                    type: SquaddieConditionType.ARMOR,
                    amount: { amount: 3 },
                    duration: undefined,
                    source: SquaddieConditionSource.PHYSICAL,
                }),
                SquaddieConditionService.new({
                    type: SquaddieConditionType.ARMOR,
                    amount: { amount: -2 },
                    duration: undefined,
                    source: SquaddieConditionSource.PHYSICAL,
                }),
                SquaddieConditionService.new({
                    type: SquaddieConditionType.ELUSIVE,
                    amount: undefined,
                    duration: undefined,
                    source: SquaddieConditionSource.PHYSICAL,
                }),
                SquaddieConditionService.new({
                    type: SquaddieConditionType.SLOWED,
                    amount: { amount: 1 },
                    duration: undefined,
                    source: SquaddieConditionSource.PHYSICAL,
                }),
            ],
        })

        const treatAllAction = SquaddieActionService.new({
            id: "treatAll",
            affiliationRelationship: {
                self: false,
                friend: false,
                foe: true,
            },
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {},
            },
            effectOnTarget: {
                [DegreeOfSuccess.SUCCESS]: {
                    conditions: {
                        treat: {
                            all: true,
                            types: [],
                            amount: 1,
                        },
                    },
                },
            },
        })
        actionManager.addOrUpdate(treatAllAction)

        const results = SquaddieActionResultCalculator.calculateResult({
            actor: {
                inBattleSquaddieId: actorInBattleSquaddieId,
                outOfBattleSquaddieId: actorOutOfBattleSquaddieId,
            },
            targets: [
                {
                    inBattleSquaddieId: targetInBattleSquaddieId,
                    outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
                },
            ],
            action: {
                id: treatAllAction.id,
            },
            degreeOfSuccess: DegreeOfSuccess.SUCCESS,
            managers: {
                inBattleSquaddieManager,
                squaddieActionManager: actionManager,
            },
        })

        expect(results[0].battleSquaddieId.outOfBattleSquaddieId).toEqual(
            targetOutOfBattleSquaddieId
        )
        expect(results[0].treat!.treatedConditions!.size).toEqual(2)
        expect(
            results[0].treat!.treatedConditions!.get(
                SquaddieConditionType.SLOWED
            )
        ).toEqual([
            SquaddieConditionService.new({
                type: SquaddieConditionType.SLOWED,
                amount: { amount: 0 },
                duration: undefined,
                source: SquaddieConditionSource.PHYSICAL,
            }),
        ])
        expect(
            results[0].treat!.treatedConditions!.get(
                SquaddieConditionType.ARMOR
            )
        ).toEqual([
            SquaddieConditionService.new({
                type: SquaddieConditionType.ARMOR,
                amount: { amount: -1 },
                duration: undefined,
                source: SquaddieConditionSource.PHYSICAL,
            }),
        ])
        expect(
            results[0].treat!.treatedConditions!.get(
                SquaddieConditionType.ARMOR
            )
        ).toEqual([
            SquaddieConditionService.new({
                type: SquaddieConditionType.ARMOR,
                amount: { amount: -1 },
                duration: undefined,
                source: SquaddieConditionSource.PHYSICAL,
            }),
        ])

        ApplySquaddieChangeService.applyChangesToSquaddies({
            inBattleSquaddieManager,
            squaddieChanges: results,
        })

        const conditions = inBattleSquaddieManager.getSquaddieConditions({
            inBattleSquaddieId: targetInBattleSquaddieId,
            outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
        })
        expect(conditions.has(SquaddieConditionType.SLOWED)).toBeFalsy()
        expect(conditions.get(SquaddieConditionType.ELUSIVE)).toHaveLength(1)
        expect(conditions.get(SquaddieConditionType.ARMOR)).toHaveLength(2)
    })
})
