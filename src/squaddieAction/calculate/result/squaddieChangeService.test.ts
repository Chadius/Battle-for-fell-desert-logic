import { beforeEach, describe, expect, it } from "vitest"
import {
    type SerializedSquaddieChange,
    type SquaddieChange,
    SquaddieChangeService,
} from "./squaddieChange.js"
import { AttributeScore } from "../../../proficiency/attributeScore.js"
import { CoordinateMovePathMoveType } from "../../../coordinateMap/path/path.js"
import {
    type SquaddieCondition,
    SquaddieConditionDecaysAt,
    SquaddieConditionService,
    SquaddieConditionSource,
    SquaddieConditionType,
} from "../../../proficiency/squaddieCondition.js"

const createSlowed = (amount: number): SquaddieCondition =>
    SquaddieConditionService.new({
        type: SquaddieConditionType.SLOWED,
        amount: { amount },
        duration: { duration: 2, decaysAt: SquaddieConditionDecaysAt.TURN_END },
        source: SquaddieConditionSource.PHYSICAL,
    })

const createChangeWithEveryField = (): Required<SquaddieChange> => ({
    battleSquaddieId: {
        inBattleSquaddieId: 1,
        outOfBattleSquaddieId: "squaddie-1",
    },
    actionPoints: { spent: 2, restore: { net: 1, raw: 3 } },
    damage: {
        net: 5,
        raw: 7,
        absorbed: 2,
        willKo: true,
        type: AttributeScore.BODY,
        sneakAttackDamage: 1,
    },
    healing: { net: 3, raw: 4 },
    conditionsAdded: [createSlowed(3)],
    dispel: {
        dispelledConditions: new Map([
            [SquaddieConditionType.SLOWED, [createSlowed(2)]],
        ]),
        conditionTypes: { types: [SquaddieConditionType.SLOWED] },
        amount: 2,
    },
    treat: {
        treatedConditions: new Map([
            [SquaddieConditionType.SLOWED, [createSlowed(1)]],
        ]),
        conditionTypes: { all: true },
        amount: 1,
    },
    movement: {
        expectedPath: {
            steps: [
                {
                    row: 0,
                    col: 0,
                    moveType: CoordinateMovePathMoveType.START,
                    moveCost: 0,
                },
                {
                    row: 0,
                    col: 1,
                    moveType: CoordinateMovePathMoveType.END,
                    moveCost: 1,
                },
            ],
        },
    },
    cooldown: { actionId: "cooldown-action", turnsRemaining: 2 },
    actionUse: { actionId: "used-action" },
    cooldownCleared: { actionId: "cleared-action" },
    actionUseRefunded: { actionId: "refunded-action" },
    multipleAttackPenalty: { contribution: 1 },
    multipleAttackPenaltyRefunded: { contribution: 2 },
})

describe("SquaddieChangeService", () => {
    describe("clone", () => {
        it("copies every field", () => {
            const original = createChangeWithEveryField()

            expect(SquaddieChangeService.clone(original)).toEqual(original)
        })

        describe("when a result names only its squaddie", () => {
            const original: SquaddieChange = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
            }

            it("keeps the squaddie's ID", () => {
                const cloned = SquaddieChangeService.clone(original)

                expect(cloned.battleSquaddieId).toEqual(
                    original.battleSquaddieId
                )
            })

            it("gives the clone its own battleSquaddieId", () => {
                const cloned = SquaddieChangeService.clone(original)

                expect(cloned.battleSquaddieId).not.toBe(
                    original.battleSquaddieId
                )
            })
        })

        it("deep clones damage field", () => {
            const original: SquaddieChange = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
                damage: {
                    net: 5,
                    raw: 7,
                    absorbed: 2,
                    willKo: false,
                    type: undefined,
                },
            }

            const cloned = SquaddieChangeService.clone(original)

            expect(cloned.damage?.net).toBe(5)
            expect(cloned.damage).not.toBe(original.damage)
        })

        it("deep clones healing field", () => {
            const original: SquaddieChange = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
                healing: { net: 3, raw: 5 },
            }

            const cloned = SquaddieChangeService.clone(original)

            expect(cloned.healing?.net).toBe(3)
            expect(cloned.healing).not.toBe(original.healing)
        })

        it("deep clones actionPoints field", () => {
            const original: SquaddieChange = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
                actionPoints: {
                    spent: 2,
                    restore: { net: 1, raw: 1 },
                },
            }

            const cloned = SquaddieChangeService.clone(original)

            expect(cloned.actionPoints?.spent).toBe(2)
            expect(cloned.actionPoints?.restore?.net).toBe(1)
            expect(cloned.actionPoints).not.toBe(original.actionPoints)
        })

        describe("when the clone's conditions are changed", () => {
            let original: Required<SquaddieChange>
            let cloned: SquaddieChange

            beforeEach(() => {
                original = createChangeWithEveryField()
                cloned = SquaddieChangeService.clone(original)
            })

            const weaken = (condition: Omit<SquaddieCondition, "type">) => {
                condition.amount!.current = 0
                condition.limit.duration!.duration = 0
            }

            it("leaves the original's added conditions alone", () => {
                weaken(cloned.conditionsAdded![0])

                expect(original.conditionsAdded).toEqual([createSlowed(3)])
            })

            it("leaves the original's dispelled conditions alone", () => {
                weaken(
                    cloned.dispel!.dispelledConditions!.get(
                        SquaddieConditionType.SLOWED
                    )![0]
                )

                expect(
                    original.dispel.dispelledConditions!.get(
                        SquaddieConditionType.SLOWED
                    )
                ).toEqual([createSlowed(2)])
            })

            it("leaves the original's treated conditions alone", () => {
                weaken(
                    cloned.treat!.treatedConditions!.get(
                        SquaddieConditionType.SLOWED
                    )![0]
                )

                expect(
                    original.treat.treatedConditions!.get(
                        SquaddieConditionType.SLOWED
                    )
                ).toEqual([createSlowed(1)])
            })
        })
    })

    describe("serialize", () => {
        it("converts basic result to serializable format", () => {
            const squaddieChange: SquaddieChange = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
            }

            const serialized = SquaddieChangeService.serialize(squaddieChange)

            expect(serialized.battleSquaddieId).toEqual({
                inBattleSquaddieId: 1,
                outOfBattleSquaddieId: "squaddie-1",
            })
        })

        it("converts dispel Map to object", () => {
            const dispelledConditions = new Map([
                [
                    SquaddieConditionType.SLOWED,
                    [
                        SquaddieConditionService.new({
                            type: SquaddieConditionType.SLOWED,
                            amount: { amount: 2 },
                            duration: undefined,
                            source: SquaddieConditionSource.PHYSICAL,
                        }),
                    ],
                ],
            ])

            const squaddieChange: SquaddieChange = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
                dispel: {
                    dispelledConditions,
                    conditionTypes: { types: [SquaddieConditionType.SLOWED] },
                    amount: 2,
                },
            }

            const serialized = SquaddieChangeService.serialize(squaddieChange)

            expect(serialized.dispel?.dispelledConditions).not.toBeInstanceOf(
                Map
            )
            expect(
                serialized.dispel?.dispelledConditions?.[
                    SquaddieConditionType.SLOWED
                ]
            ).toEqual([
                SquaddieConditionService.new({
                    type: SquaddieConditionType.SLOWED,
                    amount: { amount: 2 },
                    duration: undefined,
                    source: SquaddieConditionSource.PHYSICAL,
                }),
            ])
        })

        it("converts treat Map to object", () => {
            const treatedConditions = new Map([
                [
                    SquaddieConditionType.SLOWED,
                    [
                        SquaddieConditionService.new({
                            type: SquaddieConditionType.SLOWED,
                            amount: { amount: 1 },
                            duration: undefined,
                            source: SquaddieConditionSource.PHYSICAL,
                        }),
                    ],
                ],
            ])

            const squaddieChange: SquaddieChange = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
                treat: {
                    treatedConditions,
                    conditionTypes: { types: [SquaddieConditionType.SLOWED] },
                    amount: 1,
                },
            }

            const serialized = SquaddieChangeService.serialize(squaddieChange)

            expect(serialized.treat?.treatedConditions).not.toBeInstanceOf(Map)
            expect(
                serialized.treat?.treatedConditions?.[
                    SquaddieConditionType.SLOWED
                ]
            ).toEqual([
                SquaddieConditionService.new({
                    type: SquaddieConditionType.SLOWED,
                    amount: { amount: 1 },
                    duration: undefined,
                    source: SquaddieConditionSource.PHYSICAL,
                }),
            ])
        })

        it("can be JSON stringified and parsed", () => {
            const squaddieChange: SquaddieChange = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
                damage: {
                    net: 5,
                    raw: 7,
                    absorbed: 2,
                    willKo: false,
                    type: undefined,
                },
            }

            const serialized = SquaddieChangeService.serialize(squaddieChange)
            const jsonString = JSON.stringify(serialized)
            const parsed = JSON.parse(jsonString)

            expect(parsed.battleSquaddieId).toEqual(
                squaddieChange.battleSquaddieId
            )
            expect(parsed.damage.net).toBe(5)
        })
    })

    describe("deserialize", () => {
        it("converts basic serializable to result", () => {
            const serialized = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
            }

            const result = SquaddieChangeService.deserialize(serialized)

            expect(result.battleSquaddieId).toEqual({
                inBattleSquaddieId: 1,
                outOfBattleSquaddieId: "squaddie-1",
            })
        })

        it("converts dispel object to Map", () => {
            const serialized = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
                dispel: {
                    dispelledConditions: {
                        [SquaddieConditionType.SLOWED]: [
                            {
                                amount: { current: 2, base: undefined },
                                limit: { duration: undefined },
                                source: SquaddieConditionSource.PHYSICAL,
                            },
                        ],
                    },
                    conditionTypes: { types: [SquaddieConditionType.SLOWED] },
                    amount: 2,
                },
            }

            const result = SquaddieChangeService.deserialize(serialized)

            expect(result.dispel?.dispelledConditions).toBeInstanceOf(Map)
            expect(
                result.dispel?.dispelledConditions?.get(
                    SquaddieConditionType.SLOWED
                )
            ).toHaveLength(1)

            let { type, ...conditionExceptType } = SquaddieConditionService.new(
                {
                    type: SquaddieConditionType.SLOWED,
                    amount: { amount: 2 },
                    duration: undefined,
                    source: SquaddieConditionSource.PHYSICAL,
                }
            )
            expect(
                result.dispel?.dispelledConditions?.get(
                    SquaddieConditionType.SLOWED
                )![0]
            ).toEqual(conditionExceptType)
        })

        it("converts treat object to Map", () => {
            const serialized = {
                battleSquaddieId: {
                    inBattleSquaddieId: 1,
                    outOfBattleSquaddieId: "squaddie-1",
                },
                treat: {
                    treatedConditions: {
                        [SquaddieConditionType.SLOWED]: [
                            {
                                amount: { current: 1, base: undefined },
                                limit: { duration: undefined },
                                source: SquaddieConditionSource.PHYSICAL,
                            },
                        ],
                    },
                    conditionTypes: { types: [SquaddieConditionType.SLOWED] },
                    amount: 1,
                },
            }

            const result = SquaddieChangeService.deserialize(serialized)

            expect(result.treat?.treatedConditions).toBeInstanceOf(Map)
            expect(
                result.treat?.treatedConditions?.get(
                    SquaddieConditionType.SLOWED
                )
            ).toHaveLength(1)

            let { type, ...conditionExceptType } = SquaddieConditionService.new(
                {
                    type: SquaddieConditionType.SLOWED,
                    amount: { amount: 1 },
                    duration: undefined,
                    source: SquaddieConditionSource.PHYSICAL,
                }
            )

            expect(
                result.treat?.treatedConditions?.get(
                    SquaddieConditionType.SLOWED
                )![0]
            ).toEqual(conditionExceptType)
        })
    })

    describe("when a serialized change is edited", () => {
        it("leaves the original change alone", () => {
            const original = createChangeWithEveryField()

            const serialized = SquaddieChangeService.serialize(original)
            serialized.conditionsAdded![0].amount!.current = 0
            serialized.dispel!.dispelledConditions![
                SquaddieConditionType.SLOWED
            ][0].amount!.current = 0

            expect(original).toEqual(createChangeWithEveryField())
        })
    })

    describe("when a change is saved as JSON and loaded again", () => {
        it("keeps every field", () => {
            const original = createChangeWithEveryField()

            const json = JSON.stringify(
                SquaddieChangeService.serialize(original)
            )
            const loaded = SquaddieChangeService.deserialize(
                JSON.parse(json) as SerializedSquaddieChange
            )

            expect(loaded).toEqual(original)
        })
    })
})
