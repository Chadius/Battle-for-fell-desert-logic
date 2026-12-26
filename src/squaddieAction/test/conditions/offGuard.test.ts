import { beforeEach, describe, expect, it } from "vitest"
import {
    type SquaddieAction,
    SquaddieActionService,
} from "../../squaddieAction.js"
import { SquaddieActionManager } from "../../squaddieActionManager.js"
import { SquaddieActionCollectionService } from "../../squaddieActionCollection.js"
import { InBattleSquaddieManager } from "../../../squaddie/inBattle/inBattleSquaddieManager.js"
import { InBattleSquaddieCollectionService } from "../../../squaddie/inBattle/inBattleSquaddieCollection.js"
import { OutOfBattleSquaddieService } from "../../../squaddie/outOfBattle/outOfBattleSquaddie.js"
import { SquaddieAffiliation } from "../../../affiliation/affiliation.js"
import { OutOfBattleSquaddieTestSetup } from "../../../testUtils/outOfBattleSquaddieTestSetup.js"
import type { OutOfBattleSquaddieManager } from "../../../squaddie/outOfBattle/outOfBattleSquaddieManager.js"
import { ProficiencyType } from "../../../proficiency/proficiencyLevel.js"
import { ActionRange } from "../../actionRange.js"
import { CoordinateGeneratorShape } from "../../../coordinateMap/shape.js"
import { DegreeOfSuccess } from "../../../degreesOfSuccess/degreeOfSuccess.js"
import {
    SquaddieConditionDecaysAt,
    SquaddieConditionService,
    SquaddieConditionSource,
    SquaddieConditionType,
} from "../../../proficiency/squaddieCondition.js"
import { SquaddieActionResultCalculator } from "../../calculate/result/squaddieActionResultCalculator.js"
import { ApplySquaddieChangeService } from "../../apply/applySquaddieChangeService"
import { SquaddieActionForecastCalculator } from "../../calculate/forecast/squaddieActionForecastCalculator.js"
import { RollGenerator } from "../../calculate/roll/rollGenerator.js"
import { SquaddieIdConverterService } from "../../../squaddie/idConverterService.js"
import { CoordinateMapCollectionManager } from "../../../coordinateMap/coordinateMapManager.js"
import { CoordinateMapCollectionService } from "../../../coordinateMap/coordinateMapCollection.js"
import { CoordinateMapService } from "../../../coordinateMap/coordinateMap.js"
import { BattleSquaddieIdService } from "../../../squaddie/inBattle/battleSquaddieId.js"

describe("OFF_GUARD condition", () => {
    let outOfBattleSquaddieManager: OutOfBattleSquaddieManager
    let inBattleSquaddieManager: InBattleSquaddieManager
    let actionManager: SquaddieActionManager
    let actor: { inBattleSquaddieId: number; outOfBattleSquaddieId: string }
    let target: { inBattleSquaddieId: number; outOfBattleSquaddieId: string }

    const addOffGuardToTarget = () => {
        inBattleSquaddieManager.addConditionsToSquaddie({
            battleSquaddieId: target,
            conditions: [
                SquaddieConditionService.new({
                    type: SquaddieConditionType.OFF_GUARD,
                    amount: undefined,
                    duration: {
                        duration: 1,
                        decaysAt: SquaddieConditionDecaysAt.TURN_END,
                    },
                    source: SquaddieConditionSource.ELEMENTAL,
                }),
            ],
        })
    }

    beforeEach(() => {
        const result =
            OutOfBattleSquaddieTestSetup.createManagerWithTestAttributeSheet({
                sheetId: "sheet",
                attributeSheetOptions: { rank: 0 },
            })
        outOfBattleSquaddieManager = result.manager

        outOfBattleSquaddieManager.addOrUpdateSquaddie(
            OutOfBattleSquaddieService.new({
                id: "actor",
                actionIds: [],
                attributeSheetId: "sheet",
                affiliation: SquaddieAffiliation.PLAYER,
            })
        )
        outOfBattleSquaddieManager.addOrUpdateSquaddie(
            OutOfBattleSquaddieService.new({
                id: "target",
                actionIds: [],
                attributeSheetId: "sheet",
                affiliation: SquaddieAffiliation.ENEMY,
            })
        )

        inBattleSquaddieManager = new InBattleSquaddieManager(
            InBattleSquaddieCollectionService.new(),
            outOfBattleSquaddieManager
        )

        const { inBattleSquaddieId: actorId } =
            inBattleSquaddieManager.createNewSquaddie({
                outOfBattleSquaddieId: "actor",
            })
        actor = { inBattleSquaddieId: actorId, outOfBattleSquaddieId: "actor" }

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

    describe("Acid Spit applies OFF_GUARD on a successful hit", () => {
        let acidSpitAction: SquaddieAction

        beforeEach(() => {
            acidSpitAction = SquaddieActionService.new({
                id: "acidSpit",
                proficiency: ProficiencyType.WEAPON_NATURAL,
                targeting: {
                    range: ActionRange.MEDIUM,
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
                        conditions: {
                            add: [
                                SquaddieConditionService.new({
                                    type: SquaddieConditionType.OFF_GUARD,
                                    amount: undefined,
                                    duration: {
                                        duration: 1,
                                        decaysAt:
                                            SquaddieConditionDecaysAt.TURN_END,
                                    },
                                    source: SquaddieConditionSource.ELEMENTAL,
                                }),
                            ],
                        },
                    },
                },
            })
            actionManager.addOrUpdate(acidSpitAction)
        })

        it("applies OFF_GUARD to the target on a successful hit", () => {
            const squaddieChanges =
                SquaddieActionResultCalculator.calculateResult({
                    degreeOfSuccess: DegreeOfSuccess.SUCCESS,
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    actor,
                    targets: [target],
                    action: { id: acidSpitAction.id },
                })

            ApplySquaddieChangeService.applyChangesToSquaddies({
                inBattleSquaddieManager,
                squaddieChanges,
            })

            const conditions = inBattleSquaddieManager.getSquaddieConditions({
                inBattleSquaddieId: target.inBattleSquaddieId,
                outOfBattleSquaddieId: target.outOfBattleSquaddieId,
            })
            expect(conditions.has(SquaddieConditionType.OFF_GUARD)).toBe(true)
        })

        it("does not apply OFF_GUARD when the attack fails", () => {
            const squaddieChanges =
                SquaddieActionResultCalculator.calculateResult({
                    degreeOfSuccess: DegreeOfSuccess.FAILURE,
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    actor,
                    targets: [target],
                    action: { id: acidSpitAction.id },
                })

            ApplySquaddieChangeService.applyChangesToSquaddies({
                inBattleSquaddieManager,
                squaddieChanges,
            })

            const conditions = inBattleSquaddieManager.getSquaddieConditions({
                inBattleSquaddieId: target.inBattleSquaddieId,
                outOfBattleSquaddieId: target.outOfBattleSquaddieId,
            })
            expect(conditions.has(SquaddieConditionType.OFF_GUARD)).toBe(false)
        })
    })

    describe("Forecast reflects reduced ARMOR defense", () => {
        let weaponAction: SquaddieAction

        beforeEach(() => {
            weaponAction = SquaddieActionService.new({
                id: "weaponAttack",
                proficiency: ProficiencyType.WEAPON_NATURAL,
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
                            raw: 1,
                            targetProficiency: ProficiencyType.ARMOR,
                        },
                    },
                },
            })
            actionManager.addOrUpdate(weaponAction)
        })

        it("shows higher SUCCESS probability when target has OFF_GUARD", () => {
            const baselineForecast =
                SquaddieActionForecastCalculator.forecastChanceToHit({
                    inBattleSquaddieManager,
                    actor,
                    targets: [target],
                    action: { id: weaponAction.id, manager: actionManager },
                })

            addOffGuardToTarget()

            const offGuardForecast =
                SquaddieActionForecastCalculator.forecastChanceToHit({
                    inBattleSquaddieManager,
                    actor,
                    targets: [target],
                    action: { id: weaponAction.id, manager: actionManager },
                })

            const successKey = SquaddieActionForecastCalculator.getForecastKey({
                battleSquaddieId: target,
                degreeOfSuccess: DegreeOfSuccess.SUCCESS,
            })
            const failureKey = SquaddieActionForecastCalculator.getForecastKey({
                battleSquaddieId: target,
                degreeOfSuccess: DegreeOfSuccess.FAILURE,
            })

            expect(offGuardForecast.get(successKey)).toBeGreaterThan(
                baselineForecast.get(successKey) ?? 0
            )
            expect(offGuardForecast.get(failureKey)).toBeLessThan(
                baselineForecast.get(failureKey) ?? 36
            )
        })
    })

    describe("OFF_GUARD shifts attack outcomes", () => {
        let weaponAction: SquaddieAction

        beforeEach(() => {
            weaponAction = SquaddieActionService.new({
                id: "weaponAttack",
                proficiency: ProficiencyType.WEAPON_NATURAL,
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
                            raw: 1,
                            targetProficiency: ProficiencyType.ARMOR,
                        },
                    },
                },
            })
            actionManager.addOrUpdate(weaponAction)
        })

        const getDegreeOfSuccessForTarget = (
            rolls: number[],
            ibsManager: InBattleSquaddieManager
        ) => {
            const result =
                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor,
                    targets: [target],
                    action: { id: weaponAction.id },
                    managers: {
                        inBattleSquaddieManager: ibsManager,
                        squaddieActionManager: actionManager,
                    },
                    rollGenerator: new RollGenerator(rolls),
                })
            const targetKey = SquaddieIdConverterService.squaddieIdToKey(target)
            return result.targetResults.get(targetKey)?.degreeOfSuccess
        }

        it("changes from FAILURE to SUCCESS when target has OFF_GUARD", () => {
            expect(
                getDegreeOfSuccessForTarget([3, 2], inBattleSquaddieManager)
            ).toBe(DegreeOfSuccess.FAILURE)

            addOffGuardToTarget()
            expect(
                getDegreeOfSuccessForTarget([3, 2], inBattleSquaddieManager)
            ).toBe(DegreeOfSuccess.SUCCESS)
        })

        it("changes from SUCCESS to CRITICAL when target has OFF_GUARD", () => {
            expect(
                getDegreeOfSuccessForTarget([5, 6], inBattleSquaddieManager)
            ).toBe(DegreeOfSuccess.SUCCESS)

            addOffGuardToTarget()
            expect(
                getDegreeOfSuccessForTarget([5, 6], inBattleSquaddieManager)
            ).toBe(DegreeOfSuccess.CRITICAL)
        })
    })

    describe("Flanking shifts attack outcomes", () => {
        const MAP_ID = "flanking_test_map"
        let weaponAction: SquaddieAction
        let ally: { inBattleSquaddieId: number; outOfBattleSquaddieId: string }
        let nonFlanker: {
            inBattleSquaddieId: number
            outOfBattleSquaddieId: string
        }
        let coordinateMapCollectionManager: CoordinateMapCollectionManager

        const buildFlankingMap = () => {
            const map = CoordinateMapService.new({
                id: MAP_ID,
                movementProperties: ["1 1 1", "1 1 1"],
            })
            const manager = new CoordinateMapCollectionManager(
                CoordinateMapCollectionService.new()
            )
            manager.addOrUpdate({ map })
            manager.addSquaddie({
                mapId: MAP_ID,
                battleSquaddieId: actor,
                coordinate: { row: 0, col: 0 },
            })
            manager.addSquaddie({
                mapId: MAP_ID,
                battleSquaddieId: target,
                coordinate: { row: 0, col: 1 },
            })
            manager.addSquaddie({
                mapId: MAP_ID,
                battleSquaddieId: ally,
                coordinate: { row: 0, col: 2 },
            })
            return manager
        }

        const getDegreeForActor = (
            actorId: {
                inBattleSquaddieId: number
                outOfBattleSquaddieId: string
            },
            rolls: number[],
            mapManager?: CoordinateMapCollectionManager
        ) => {
            const result =
                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor: actorId,
                    targets: [target],
                    action: { id: weaponAction.id },
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                        coordinateMapCollectionManager: mapManager,
                    },
                    rollGenerator: new RollGenerator(rolls),
                    map: mapManager ? { mapId: MAP_ID } : undefined,
                })
            const targetKey = SquaddieIdConverterService.squaddieIdToKey(target)
            return result.targetResults.get(targetKey)?.degreeOfSuccess
        }

        const getFlankingActorSuccessBreakdown = () =>
            SquaddieActionResultCalculator.calculateForecastedResults({
                actor,
                targets: [target],
                action: { id: weaponAction.id, manager: actionManager },
                inBattleSquaddieManager,
                map: {
                    mapId: MAP_ID,
                    manager: coordinateMapCollectionManager,
                },
            }).find(
                (forecast) =>
                    forecast.battleSquaddieId.inBattleSquaddieId ===
                        target.inBattleSquaddieId &&
                    forecast.degreeOfSuccess === DegreeOfSuccess.SUCCESS
            )?.modifierBreakdown

        beforeEach(() => {
            weaponAction = SquaddieActionService.new({
                id: "weaponAttack",
                proficiency: ProficiencyType.WEAPON_NATURAL,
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
                            raw: 1,
                            targetProficiency: ProficiencyType.ARMOR,
                        },
                    },
                },
            })
            actionManager.addOrUpdate(weaponAction)

            outOfBattleSquaddieManager.addOrUpdateSquaddie(
                OutOfBattleSquaddieService.new({
                    id: "ally",
                    actionIds: [],
                    attributeSheetId: "sheet",
                    affiliation: SquaddieAffiliation.ALLY,
                })
            )
            const { inBattleSquaddieId: allyId } =
                inBattleSquaddieManager.createNewSquaddie({
                    outOfBattleSquaddieId: "ally",
                })
            ally = { inBattleSquaddieId: allyId, outOfBattleSquaddieId: "ally" }

            outOfBattleSquaddieManager.addOrUpdateSquaddie(
                OutOfBattleSquaddieService.new({
                    id: "nonFlanker",
                    actionIds: [],
                    attributeSheetId: "sheet",
                    affiliation: SquaddieAffiliation.PLAYER,
                })
            )
            const { inBattleSquaddieId: nonFlankerId } =
                inBattleSquaddieManager.createNewSquaddie({
                    outOfBattleSquaddieId: "nonFlanker",
                })
            nonFlanker = {
                inBattleSquaddieId: nonFlankerId,
                outOfBattleSquaddieId: "nonFlanker",
            }

            coordinateMapCollectionManager = buildFlankingMap()
            coordinateMapCollectionManager.addSquaddie({
                mapId: MAP_ID,
                battleSquaddieId: nonFlanker,
                coordinate: { row: 1, col: 0 },
            })
        })

        it("changes from FAILURE to SUCCESS when actor is flanking", () => {
            expect(getDegreeForActor(actor, [3, 2])).toBe(
                DegreeOfSuccess.FAILURE
            )

            expect(
                getDegreeForActor(actor, [3, 2], coordinateMapCollectionManager)
            ).toBe(DegreeOfSuccess.SUCCESS)
        })

        it("flanking does not stack with OFF_GUARD", () => {
            inBattleSquaddieManager.addConditionsToSquaddie({
                battleSquaddieId: target,
                conditions: [
                    SquaddieConditionService.new({
                        type: SquaddieConditionType.OFF_GUARD,
                        amount: undefined,
                        duration: {
                            duration: 1,
                            decaysAt: SquaddieConditionDecaysAt.TURN_END,
                        },
                        source: SquaddieConditionSource.ELEMENTAL,
                    }),
                ],
            })

            const forecastResults =
                SquaddieActionResultCalculator.calculateForecastedResults({
                    actor,
                    targets: [target],
                    action: { id: weaponAction.id, manager: actionManager },
                    inBattleSquaddieManager,
                    map: {
                        mapId: MAP_ID,
                        manager: coordinateMapCollectionManager,
                    },
                })

            const successResult = forecastResults.find(
                (r) =>
                    BattleSquaddieIdService.isSameSquaddie(
                        r.battleSquaddieId,
                        target
                    ) && r.degreeOfSuccess === DegreeOfSuccess.SUCCESS
            )
            expect(successResult?.modifierBreakdown?.targetDefensiveBonus).toBe(
                -1
            )
            expect(successResult?.modifierBreakdown?.isFlankingTarget).toBe(
                true
            )
        })

        it("does not count the flank as making an Off-Guard target Off-Guard", () => {
            addOffGuardToTarget()

            const breakdown = getFlankingActorSuccessBreakdown()

            expect(breakdown?.isTargetOffGuardByFlanking).toBe(false)
        })

        it("non-flanking actor does not benefit", () => {
            expect(
                getDegreeForActor(
                    nonFlanker,
                    [3, 2],
                    coordinateMapCollectionManager
                )
            ).toBe(DegreeOfSuccess.FAILURE)
        })

        it("calculateForecastedResults exposes isFlankingTarget for the flanking actor", () => {
            const forecastResults =
                SquaddieActionResultCalculator.calculateForecastedResults({
                    actor,
                    targets: [target],
                    action: { id: weaponAction.id, manager: actionManager },
                    inBattleSquaddieManager,
                    map: {
                        mapId: MAP_ID,
                        manager: coordinateMapCollectionManager,
                    },
                })

            const anyResult = forecastResults.find((r) =>
                BattleSquaddieIdService.isSameSquaddie(
                    r.battleSquaddieId,
                    target
                )
            )
            expect(anyResult?.modifierBreakdown?.isFlankingTarget).toBe(true)
        })

        it("reports that the flank made the target Off-Guard", () => {
            const breakdown = getFlankingActorSuccessBreakdown()

            expect(breakdown?.isTargetOffGuardByFlanking).toBe(true)
        })
    })

    describe("DEFEND_BODY attack is unaffected by OFF_GUARD", () => {
        let bodyAttackAction: SquaddieAction

        beforeEach(() => {
            bodyAttackAction = SquaddieActionService.new({
                id: "bodyAttack",
                proficiency: ProficiencyType.SKILL_BODY,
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
                            raw: 1,
                            targetProficiency: ProficiencyType.DEFEND_BODY,
                        },
                    },
                },
            })
            actionManager.addOrUpdate(bodyAttackAction)
        })

        it("produces the same outcome with or without OFF_GUARD on the target", () => {
            const resultWithout =
                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor,
                    targets: [target],
                    action: { id: bodyAttackAction.id },
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    rollGenerator: new RollGenerator([3, 2]),
                })
            const targetKey = SquaddieIdConverterService.squaddieIdToKey(target)
            const degreeWithout =
                resultWithout.targetResults.get(targetKey)?.degreeOfSuccess

            addOffGuardToTarget()

            const resultWith =
                SquaddieActionResultCalculator.calculateActionResultsWithRolls({
                    actor,
                    targets: [target],
                    action: { id: bodyAttackAction.id },
                    managers: {
                        inBattleSquaddieManager,
                        squaddieActionManager: actionManager,
                    },
                    rollGenerator: new RollGenerator([3, 2]),
                })
            const degreeWith =
                resultWith.targetResults.get(targetKey)?.degreeOfSuccess

            expect(degreeWithout).toBe(DegreeOfSuccess.FAILURE)
            expect(degreeWith).toBe(DegreeOfSuccess.FAILURE)
        })
    })
})
