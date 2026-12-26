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
    type SerializedSquaddieChange,
    type SquaddieChange,
} from "../../squaddieAction/calculate/result/squaddieChange.js"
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

            const squaddieChange: SquaddieChange = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie1",
                },
            }

            const entry = SquaddieTurnActionRecordService.new({
                action,
                squaddieChanges: [squaddieChange],
            })

            expect(entry.action.id).toBe("action1")
            expect(entry.squaddieChanges).toHaveLength(1)
            expect(entry.squaddieChanges[0].battleSquaddieId).toEqual({
                inBattleSquaddieId: 1,
                outOfBattleSquaddieId: "squaddie1",
            })
        })

        it("creates entry with action points", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction

            const squaddieChange: SquaddieChange = {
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
                squaddieChanges: [squaddieChange],
            })

            expect(entry.squaddieChanges[0].actionPoints).toEqual({
                spent: 2,
                restore: { net: 1, raw: 1 },
            })
        })

        it("creates entry with damage", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction

            const squaddieChange: SquaddieChange = {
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
                squaddieChanges: [squaddieChange],
            })

            expect(entry.squaddieChanges[0].damage).toEqual({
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

            const squaddieChange: SquaddieChange = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie1",
                },
                healing: { net: 5, raw: 5 },
            }

            const entry = SquaddieTurnActionRecordService.new({
                action,
                squaddieChanges: [squaddieChange],
            })

            expect(entry.squaddieChanges[0].healing).toEqual({ net: 5, raw: 5 })
        })

        it("creates entry with conditions added", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction

            const squaddieChange: SquaddieChange = {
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
                squaddieChanges: [squaddieChange],
            })

            expect(entry.squaddieChanges[0].conditionsAdded).toHaveLength(1)
            expect(entry.squaddieChanges[0].conditionsAdded?.[0].type).toBe(
                SquaddieConditionType.HUSTLE
            )
        })

        it("deep clones movement path", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction

            const squaddieChange: SquaddieChange = {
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
                    },
                },
            }

            const entry = SquaddieTurnActionRecordService.new({
                action,
                squaddieChanges: [squaddieChange],
            })

            const clonedSteps =
                entry.squaddieChanges[0].movement?.expectedPath.steps
            expect(clonedSteps).toEqual(
                squaddieChange.movement?.expectedPath.steps
            )
            expect(clonedSteps).not.toBe(
                squaddieChange.movement?.expectedPath.steps
            )
        })

        it("throws error if action has no id", () => {
            const action = withoutId(
                SquaddieActionService.new({
                    id: "attack",
                    effectOnActor: { [DegreeOfSuccess.SUCCESS]: {} },
                })
            )
            const squaddieChange: SquaddieChange = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie1",
                },
            }

            expect(() =>
                SquaddieTurnActionRecordService.new({
                    action,
                    squaddieChanges: [squaddieChange],
                })
            ).toThrow(
                "[SquaddieTurnActionRecordService.new]: action must have id"
            )
        })

        it("throws error if result has no squaddie IDs", () => {
            const action: SquaddieAction = {
                id: "action1",
            } as SquaddieAction
            const squaddieChange = {} as SquaddieChange

            expect(() =>
                SquaddieTurnActionRecordService.new({
                    action,
                    squaddieChanges: [squaddieChange],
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
                squaddieChanges: [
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
            expect(entry.squaddieChanges).toHaveLength(1)
            expect(entry.squaddieChanges[0].damage?.net).toBe(10)
        })

        it("deserializes dispel with plain object", () => {
            const data = {
                action: { id: "action1", name: "Dispel" },
                squaddieChanges: [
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

            expect(
                entry.squaddieChanges[0].dispel?.dispelledConditions
            ).toBeDefined()
            expect(
                entry.squaddieChanges[0].dispel?.dispelledConditions?.get(
                    SquaddieConditionType.SLOWED
                )
            ).toHaveLength(1)
        })

        it("throws error for invalid action data", () => {
            const data = {
                action: withoutId({ id: "action1" }),
                squaddieChanges: [
                    {
                        battleSquaddieId: {
                            inBattleSquaddieId: 1,
                            outOfBattleSquaddieId: "squaddie1",
                        },
                    } as SerializedSquaddieChange,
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
                squaddieChanges: [{} as SerializedSquaddieChange],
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

            const squaddieChange: SquaddieChange = {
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
                squaddieChanges: [squaddieChange],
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

            const squaddieChange: SquaddieChange = {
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
                squaddieChanges: [squaddieChange],
            })

            const serialized = SquaddieTurnActionRecordService.serialize(entry)
            const json = JSON.stringify(serialized)
            const parsed = JSON.parse(json)
            const deserialized =
                SquaddieTurnActionRecordService.createFromJSON(parsed)

            expect(deserialized.action.id).toBe("action1")
            expect(deserialized.squaddieChanges).toHaveLength(1)
            expect(deserialized.squaddieChanges[0].damage?.net).toBe(10)
            expect(deserialized.squaddieChanges[0].healing?.net).toBe(5)
            expect(
                deserialized.squaddieChanges[0].conditionsAdded
            ).toHaveLength(1)
            expect(
                deserialized.squaddieChanges[0].dispel?.dispelledConditions?.get(
                    SquaddieConditionType.SLOWED
                )
            ).toHaveLength(1)
            expect(
                deserialized.squaddieChanges[0].movement?.expectedPath.steps
            ).toHaveLength(2)
        })
    })
})
