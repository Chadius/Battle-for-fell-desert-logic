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
import { AttributeScore } from "../../../proficiency/attributeScore.js"
import {
    ProficiencyLevel,
    ProficiencyType,
} from "../../../proficiency/proficiencyLevel.js"
import { ActionRange } from "../../actionRange.js"
import { CoordinateGeneratorShape } from "../../../coordinateMap/shape.js"
import { DegreeOfSuccess } from "../../../degreesOfSuccess/degreeOfSuccess.js"
import { SquaddieActionCollectionService } from "../../squaddieActionCollection.js"
import { ApplySquaddieChangeService } from "../../apply/applySquaddieChangeService"
import {
    SquaddieConditionService,
    SquaddieConditionSource,
    SquaddieConditionType,
} from "../../../proficiency/squaddieCondition.js"
import { SquaddieActionResultCalculator } from "../../calculate/result/squaddieActionResultCalculator.js"
import type { SquaddieChange } from "../../calculate/result/squaddieChange.js"
import { SquaddieAffiliation } from "../../../affiliation/affiliation.js"
import { OutOfBattleSquaddieTestSetup } from "../../../testUtils/outOfBattleSquaddieTestSetup.js"
import { OutOfBattleSquaddieManager } from "../../../squaddie/outOfBattle/outOfBattleSquaddieManager.js"

const findResultWithDamage = (
    squaddieChanges: SquaddieChange[]
): SquaddieChange | undefined =>
    squaddieChanges.find((result) => result.damage != undefined)

describe("Squaddie Actions against foes", () => {
    let longswordAction: SquaddieAction
    let lethalLongswordAction: SquaddieAction
    let longswordResults: SquaddieChange[]
    let lethalLongswordResults: SquaddieChange[]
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
            affiliation: SquaddieAffiliation.ENEMY,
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

        longswordAction = SquaddieActionService.new({
            id: "longsword",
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
                    actionPoints: {
                        spent: 1,
                    },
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
        actionManager.addOrUpdate(longswordAction)

        longswordResults = SquaddieActionResultCalculator.calculateResult({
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
                id: longswordAction.id,
            },
        })

        lethalLongswordAction = SquaddieActionService.new({
            id: "lethalLongsword",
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
                    actionPoints: {
                        spent: 1,
                    },
                },
            },
            effectOnTarget: {
                [DegreeOfSuccess.SUCCESS]: {
                    damage: {
                        raw: 9001,
                        targetProficiency: ProficiencyType.ARMOR,
                        attributeScoreType: AttributeScore.BODY,
                    },
                },
            },
        })

        actionManager.addOrUpdate(lethalLongswordAction)
        lethalLongswordResults = SquaddieActionResultCalculator.calculateResult(
            {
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
                    id: lethalLongswordAction.id,
                },
            }
        )
    })

    it("will add the weapon's multiple attack penalty contribution to the actor", () => {
        expect(longswordResults).toContainEqual({
            battleSquaddieId: {
                inBattleSquaddieId: actorInBattleSquaddieId,
                outOfBattleSquaddieId: actorOutOfBattleSquaddieId,
            },
            multipleAttackPenalty: { contribution: 1 },
        })
    })

    it("will calculate the expected action point spend by the actor", () => {
        expect(longswordResults[0]).toEqual(
            expect.objectContaining({
                battleSquaddieId: {
                    inBattleSquaddieId: actorInBattleSquaddieId,
                    outOfBattleSquaddieId: actorOutOfBattleSquaddieId,
                },
                actionPoints: {
                    spent: 1,
                },
            })
        )
    })

    it("will calculate damage against the target", () => {
        expect(findResultWithDamage(longswordResults)).toEqual(
            expect.objectContaining({
                battleSquaddieId: {
                    inBattleSquaddieId: targetInBattleSquaddieId,
                    outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
                },
                damage: expect.objectContaining({
                    net: longswordAction.effectOnTarget![
                        DegreeOfSuccess.SUCCESS
                    ].damage!.raw,
                    raw: longswordAction.effectOnTarget![
                        DegreeOfSuccess.SUCCESS
                    ].damage!.raw,
                    willKo: false,
                }),
            })
        )
    })

    it("knows if the damage will ko the target", () => {
        expect(findResultWithDamage(lethalLongswordResults)).toEqual(
            expect.objectContaining({
                battleSquaddieId: {
                    inBattleSquaddieId: targetInBattleSquaddieId,
                    outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
                },
                damage: expect.objectContaining({
                    net: soldierAttributeSheet.maxHitPoints,
                    raw: lethalLongswordAction.effectOnTarget![
                        DegreeOfSuccess.SUCCESS
                    ].damage!.raw,
                    willKo: true,
                }),
            })
        )
    })

    it("can apply the damage to the target", () => {
        ApplySquaddieChangeService.applyChangesToSquaddies({
            inBattleSquaddieManager,
            squaddieChanges: longswordResults,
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
                    longswordAction.effectOnTarget![DegreeOfSuccess.SUCCESS]
                        .damage!.raw,
                max: soldierAttributeSheet.maxHitPoints,
            })
        )
    })

    it("will use absorb to reduce damage taken", () => {
        inBattleSquaddieManager.addConditionsToSquaddie({
            battleSquaddieId: {
                inBattleSquaddieId: targetInBattleSquaddieId,
                outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
            },
            conditions: [
                SquaddieConditionService.new({
                    duration: undefined,
                    type: SquaddieConditionType.ABSORB,
                    amount: { amount: 1 },
                    source: SquaddieConditionSource.PHYSICAL,
                }),
            ],
        })

        const longswordPartiallyAbsorbedResults =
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
                    id: longswordAction.id,
                },
            })

        expect(findResultWithDamage(longswordPartiallyAbsorbedResults)).toEqual(
            expect.objectContaining({
                battleSquaddieId: {
                    inBattleSquaddieId: targetInBattleSquaddieId,
                    outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
                },
                damage: expect.objectContaining({
                    net:
                        longswordAction.effectOnTarget![DegreeOfSuccess.SUCCESS]
                            .damage!.raw - 1,
                    absorbed: 1,
                }),
            })
        )

        ApplySquaddieChangeService.applyChangesToSquaddies({
            inBattleSquaddieManager,
            squaddieChanges: longswordPartiallyAbsorbedResults,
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
                    longswordAction.effectOnTarget![DegreeOfSuccess.SUCCESS]
                        .damage!.raw +
                    1,
                max: soldierAttributeSheet.maxHitPoints,
            })
        )

        expect(
            inBattleSquaddieManager.calculateConditionAmountForSquaddie({
                battleSquaddieId: {
                    inBattleSquaddieId: targetInBattleSquaddieId,
                    outOfBattleSquaddieId: targetOutOfBattleSquaddieId,
                },
                conditionType: SquaddieConditionType.ABSORB,
            })
        ).toEqual(0)
    })

    it("can use dispel to remove conditions", () => {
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

        const dispelElusiveAction = SquaddieActionService.new({
            id: "dispelElusive",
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
                        dispel: {
                            all: false,
                            types: [SquaddieConditionType.ELUSIVE],
                            amount: 1,
                        },
                    },
                },
            },
        })
        actionManager.addOrUpdate(dispelElusiveAction)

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
                id: dispelElusiveAction.id,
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
        expect(
            results[0].dispel!.dispelledConditions!.get(
                SquaddieConditionType.ELUSIVE
            )
        ).toEqual([
            SquaddieConditionService.new({
                type: SquaddieConditionType.ELUSIVE,
                amount: undefined,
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
        expect(conditions.has(SquaddieConditionType.ELUSIVE)).toBeFalsy()
        expect(conditions.get(SquaddieConditionType.ARMOR)).toHaveLength(2)
        expect(conditions.get(SquaddieConditionType.SLOWED)).toHaveLength(1)
    })
})
