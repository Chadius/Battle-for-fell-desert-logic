import { beforeEach, describe, expect, it } from "vitest"
import {
    type SquaddieTurnActionRecord,
    SquaddieTurnActionRecordService,
} from "./squaddieTurnActionRecord.js"
import {
    type SquaddieAction,
    SquaddieActionService,
} from "../../squaddieAction/squaddieAction.js"
import {
    type SerializedSquaddieActionResult,
    type SquaddieActionResult,
} from "../../squaddieAction/calculate/result/squaddieActionResult.js"
import { AttributeScore } from "../../proficiency/attributeScore.js"
import {
    SquaddieConditionDecaysAt,
    SquaddieConditionService,
    SquaddieConditionSource,
    SquaddieConditionType,
} from "../../proficiency/squaddieCondition.js"
import { DegreeOfSuccess } from "../../degreesOfSuccess/degreeOfSuccess.js"

const withoutId = <T extends { id: string }>(value: T): T => {
    const { id: _removedId, ...valueWithoutId } = value
    return valueWithoutId as T
}

describe("SquaddieTurnActionRecordService", () => {
    describe("new", () => {
        it("creates entry with minimal action and result", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction

            const result: SquaddieActionResult = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie1",
                },
            }

            const entry = SquaddieTurnActionRecordService.new({
                action,
                results: [result],
            })

            expect(entry.action.id).toBe("action1")
            expect(entry.results).toHaveLength(1)
            expect(entry.results[0].battleSquaddieId).toEqual({
                inBattleSquaddieId: 1,
                outOfBattleSquaddieId: "squaddie1",
            })
        })

        it("creates entry with action points", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction

            const result: SquaddieActionResult = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie1",
                },
                actionPoints: {
                    spent: 2,
                    restore: { net: 1, raw: 1 },
                },
            }

            const entry = SquaddieTurnActionRecordService.new({
                action,
                results: [result],
            })

            expect(entry.results[0].actionPoints).toEqual({
                spent: 2,
                restore: { net: 1, raw: 1 },
            })
        })

        it("creates entry with damage", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction

            const result: SquaddieActionResult = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie1",
                },
                damage: {
                    net: 10,
                    raw: 12,
                    absorbed: 2,
                    willKo: false,
                    type: AttributeScore.BODY,
                },
            }

            const entry = SquaddieTurnActionRecordService.new({
                action,
                results: [result],
            })

            expect(entry.results[0].damage).toEqual({
                net: 10,
                raw: 12,
                absorbed: 2,
                willKo: false,
                type: AttributeScore.BODY,
            })
        })

        it("creates entry with healing", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction

            const result: SquaddieActionResult = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie1",
                },
                healing: { net: 5, raw: 5 },
            }

            const entry = SquaddieTurnActionRecordService.new({
                action,
                results: [result],
            })

            expect(entry.results[0].healing).toEqual({ net: 5, raw: 5 })
        })

        it("creates entry with conditions added", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction

            const result: SquaddieActionResult = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie1",
                },
                conditionsAdded: [
                    SquaddieConditionService.new({
                        type: SquaddieConditionType.HUSTLE,
                        amount: undefined,
                        duration: {
                            duration: 2,
                            decaysAt: SquaddieConditionDecaysAt.TURN_END,
                        },
                        source: SquaddieConditionSource.PHYSICAL,
                    }),
                ],
            }

            const entry = SquaddieTurnActionRecordService.new({
                action,
                results: [result],
            })

            expect(entry.results[0].conditionsAdded).toHaveLength(1)
            expect(entry.results[0].conditionsAdded?.[0].type).toBe(
                SquaddieConditionType.HUSTLE
            )
        })

        it("deep clones movement path", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction

            const result: SquaddieActionResult = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie1",
                },
                movement: {
                    expectedPath: {
                        steps: [
                            { row: 0, col: 0, moveType: "START", moveCost: 0 },
                            { row: 1, col: 0, moveType: "WALK", moveCost: 1 },
                        ],
                        movementInstruction: [
                            {
                                start: { row: 0, col: 0 },
                                end: { row: 1, col: 0 },
                                moveType: "WALK",
                            },
                        ],
                    },
                },
            }

            const entry = SquaddieTurnActionRecordService.new({
                action,
                results: [result],
            })

            expect(entry.results[0].movement?.expectedPath.steps).toHaveLength(
                2
            )
            expect(entry.results[0].movement?.expectedPath.steps[0]).toEqual({
                row: 0,
                col: 0,
                moveType: "START",
                moveCost: 0,
            })
            expect(
                entry.results[0].movement?.expectedPath.movementInstruction
            ).toHaveLength(1)
        })

        it("throws error if action has no id", () => {
            const action = withoutId(
                SquaddieActionService.new({
                    id: "attack",
                    effectOnActor: { [DegreeOfSuccess.SUCCESS]: {} },
                })
            )
            const result: SquaddieActionResult = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie1",
                },
            }

            expect(() =>
                SquaddieTurnActionRecordService.new({
                    action,
                    results: [result],
                })
            ).toThrow(
                "[SquaddieTurnActionRecordService.new]: action must have id"
            )
        })

        it("throws error if result has no squaddie IDs", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction
            const result = {} as SquaddieActionResult

            expect(() =>
                SquaddieTurnActionRecordService.new({
                    action,
                    results: [result],
                })
            ).toThrow(
                "[SquaddieTurnActionRecordService.new]: result must have a battleSquaddieId"
            )
        })
    })

    describe("createFromJSON", () => {
        it("deserializes valid data", () => {
            const data = {
                action: { id: "action1", name: "Attack" },
                results: [
                    {
                        battleSquaddieId: {
                            inBattleSquaddieId: 1,
                            outOfBattleSquaddieId: "squaddie1",
                        },
                        damage: {
                            net: 10,
                            raw: 12,
                            absorbed: 2,
                            willKo: false,
                            type: AttributeScore.BODY,
                        },
                    },
                ],
            }

            const entry = SquaddieTurnActionRecordService.createFromJSON(data)

            expect(entry.action.id).toBe("action1")
            expect(entry.results).toHaveLength(1)
            expect(entry.results[0].damage?.net).toBe(10)
        })

        it("deserializes dispel with plain object", () => {
            const data = {
                action: { id: "action1", name: "Dispel" },
                results: [
                    {
                        battleSquaddieId: {
                            inBattleSquaddieId: 1,
                            outOfBattleSquaddieId: "squaddie1",
                        },
                        dispel: {
                            dispelledConditions: {
                                [SquaddieConditionType.SLOWED]: [
                                    {
                                        type: SquaddieConditionType.SLOWED,
                                        amount: undefined,
                                        limit: {
                                            duration: {
                                                duration: 0,
                                                decaysAt:
                                                    SquaddieConditionDecaysAt.TURN_END,
                                            },
                                        },
                                        source: SquaddieConditionSource.PHYSICAL,
                                    },
                                ],
                            },
                            conditionTypes: {
                                types: [SquaddieConditionType.SLOWED],
                            },
                            amount: 1,
                        },
                    },
                ],
            }

            const entry = SquaddieTurnActionRecordService.createFromJSON(data)

            expect(entry.results[0].dispel?.dispelledConditions).toBeDefined()
            expect(
                entry.results[0].dispel?.dispelledConditions?.get(
                    SquaddieConditionType.SLOWED
                )
            ).toHaveLength(1)
        })

        it("throws error for invalid action data", () => {
            const data = {
                action: withoutId({ id: "action1" }),
                results: [
                    {
                        battleSquaddieId: {
                            inBattleSquaddieId: 1,
                            outOfBattleSquaddieId: "squaddie1",
                        },
                    } as SerializedSquaddieActionResult,
                ],
            }

            expect(() =>
                SquaddieTurnActionRecordService.createFromJSON(data)
            ).toThrow(
                "[SquaddieTurnActionRecordService.createFromJSON]: action must have id"
            )
        })

        it("throws error for invalid result data", () => {
            const data = {
                action: { id: "action1", name: "Attack" },
                results: [{} as SerializedSquaddieActionResult],
            }

            expect(() =>
                SquaddieTurnActionRecordService.createFromJSON(data)
            ).toThrow(
                "[SquaddieTurnActionRecordService.createFromJSON]: result must have a battleSquaddieId"
            )
        })
    })

    describe("getters", () => {
        let entry: SquaddieTurnActionRecord

        beforeEach(() => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction

            const result: SquaddieActionResult = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie1",
                },
                damage: {
                    type: AttributeScore.BODY,
                    net: 10,
                    raw: 12,
                    absorbed: 2,
                    willKo: false,
                },
            }

            entry = SquaddieTurnActionRecordService.new({
                action,
                results: [result],
            })
        })

        it("getActionId returns action id", () => {
            expect(SquaddieTurnActionRecordService.getActionId(entry)).toBe(
                "action1"
            )
        })

        it("getResults returns cloned results", () => {
            const results = SquaddieTurnActionRecordService.getResults(entry)

            expect(results).toHaveLength(1)
            expect(results[0].battleSquaddieId).toEqual({
                inBattleSquaddieId: 1,
                outOfBattleSquaddieId: "squaddie1",
            })
            expect(results[0].damage?.net).toBe(10)
        })

        it("throws error when entry is undefined", () => {
            expect(() =>
                SquaddieTurnActionRecordService.getActionId(undefined as any)
            ).toThrow(
                "[SquaddieTurnActionRecordService.getActionId]: entry must be defined"
            )
        })
    })

    describe("JSON round-trip", () => {
        it("serializes and deserializes complete entry", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction

            const dispelledMap = new Map()
            dispelledMap.set(SquaddieConditionType.SLOWED, [
                {
                    type: SquaddieConditionType.SLOWED,
                    amount: { current: 1, base: 1 },
                    limit: {
                        duration: {
                            duration: 0,
                            decaysAt: SquaddieConditionDecaysAt.TURN_END,
                        },
                    },
                },
            ])

            const result: SquaddieActionResult = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie1",
                },
                actionPoints: { spent: 3, restore: { net: 1, raw: 1 } },
                damage: {
                    net: 10,
                    raw: 12,
                    absorbed: 2,
                    willKo: false,
                    type: AttributeScore.BODY,
                },
                healing: { net: 5, raw: 5 },
                conditionsAdded: [
                    SquaddieConditionService.new({
                        type: SquaddieConditionType.HUSTLE,
                        duration: {
                            duration: 2,
                            decaysAt: SquaddieConditionDecaysAt.TURN_END,
                        },
                        amount: undefined,
                        source: SquaddieConditionSource.PHYSICAL,
                    }),
                ],
                dispel: {
                    dispelledConditions: dispelledMap,
                    conditionTypes: {
                        types: [SquaddieConditionType.SLOWED],
                    },
                    amount: 1,
                },
                movement: {
                    expectedPath: {
                        steps: [
                            { row: 0, col: 0, moveType: "START", moveCost: 0 },
                            { row: 1, col: 1, moveType: "WALK", moveCost: 1 },
                        ],
                    },
                },
            }

            const entry = SquaddieTurnActionRecordService.new({
                action,
                results: [result],
            })

            const serialized = SquaddieTurnActionRecordService.serialize(entry)
            const json = JSON.stringify(serialized)
            const parsed = JSON.parse(json)
            const deserialized =
                SquaddieTurnActionRecordService.createFromJSON(parsed)

            expect(deserialized.action.id).toBe("action1")
            expect(deserialized.results).toHaveLength(1)
            expect(deserialized.results[0].damage?.net).toBe(10)
            expect(deserialized.results[0].healing?.net).toBe(5)
            expect(deserialized.results[0].conditionsAdded).toHaveLength(1)
            expect(
                deserialized.results[0].dispel?.dispelledConditions?.get(
                    SquaddieConditionType.SLOWED
                )
            ).toHaveLength(1)
            expect(
                deserialized.results[0].movement?.expectedPath.steps
            ).toHaveLength(2)
        })
    })
})
