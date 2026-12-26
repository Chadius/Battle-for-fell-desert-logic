import { describe, expect, it } from "vitest"
import {
    type ResolvedAction,
    ResolvedActionService,
    type SerializedResolvedAction,
} from "./resolvedAction.js"
import { DegreeOfSuccess } from "../degreesOfSuccess/degreeOfSuccess.js"

describe("ResolvedActionService", () => {
    describe("serialize", () => {
        it("serializes ResolvedActions with multiple targets", () => {
            const resolvedAction: ResolvedAction = {
                actionId: "scimitar",
                actorSquaddieKey: "actor-key",
                actorRoll: [4, 5],
                targetResults: {
                    "target-1": {
                        degreeOfSuccess: DegreeOfSuccess.SUCCESS,
                        squaddieChanges: [
                            {
                                battleSquaddieId: {
                                    inBattleSquaddieId: 1,
                                    outOfBattleSquaddieId: "target-1",
                                },
                                damage: {
                                    net: 6,
                                    raw: 6,
                                    absorbed: 0,
                                    willKo: false,
                                    type: undefined,
                                },
                            },
                        ],
                    },
                    "target-2": {
                        degreeOfSuccess: DegreeOfSuccess.CRITICAL,
                        squaddieChanges: [
                            {
                                battleSquaddieId: {
                                    inBattleSquaddieId: 2,
                                    outOfBattleSquaddieId: "target-2",
                                },
                                damage: {
                                    net: 12,
                                    raw: 12,
                                    absorbed: 0,
                                    willKo: true,
                                    type: undefined,
                                },
                            },
                        ],
                    },
                },
            }

            const serialized = ResolvedActionService.serialize(resolvedAction)

            expect(serialized.actorRoll).toEqual([4, 5])
            expect(Object.keys(serialized.targetResults)).toHaveLength(2)
            expect(serialized.targetResults["target-1"].degreeOfSuccess).toBe(
                DegreeOfSuccess.SUCCESS
            )
            expect(serialized.targetResults["target-2"].degreeOfSuccess).toBe(
                DegreeOfSuccess.CRITICAL
            )
        })

        it("serializes ResolvedActions with empty targetResults", () => {
            const resolvedAction: ResolvedAction = {
                actionId: "scimitar",
                actorSquaddieKey: "actor-key",
                actorRoll: [1, 1],
                targetResults: {},
            }

            const serialized = ResolvedActionService.serialize(resolvedAction)

            expect(serialized.actorRoll).toEqual([1, 1])
            expect(Object.keys(serialized.targetResults)).toHaveLength(0)
        })
    })

    describe("deserialize", () => {
        it("deserializes SerializedResolvedActions", () => {
            const serializable: SerializedResolvedAction = {
                actionId: "scimitar",
                actorSquaddieKey: "actor-key",
                actorRoll: [3, 3],
                targetResults: {
                    "enemy-1": {
                        degreeOfSuccess: DegreeOfSuccess.SUCCESS,
                        squaddieChanges: [
                            {
                                battleSquaddieId: {
                                    inBattleSquaddieId: 5,
                                    outOfBattleSquaddieId: "enemy-1",
                                },
                                damage: {
                                    net: 4,
                                    raw: 4,
                                    absorbed: 0,
                                    willKo: false,
                                    type: undefined,
                                },
                            },
                        ],
                    },
                },
            }

            const deserialized = ResolvedActionService.deserialize(serializable)

            expect(deserialized.actorRoll).toEqual([3, 3])
            expect(deserialized.targetResults["enemy-1"]).toBeDefined()
            expect(
                deserialized.targetResults["enemy-1"].squaddieChanges[0].damage
                    ?.net
            ).toBe(4)
        })
    })

    describe("when a resolved action is saved as JSON and loaded again", () => {
        it("keeps every field", () => {
            const original: Required<ResolvedAction> = {
                actionId: "scimitar",
                actorRoll: [6, 5],
                actorSquaddieKey: "actor-key",
                targetResults: {
                    "target-a": {
                        degreeOfSuccess: DegreeOfSuccess.CRITICAL,
                        targetRoll: [2, 3],
                        squaddieChanges: [
                            {
                                battleSquaddieId: {
                                    inBattleSquaddieId: 1,
                                    outOfBattleSquaddieId: "target-a",
                                },
                                damage: {
                                    net: 15,
                                    raw: 15,
                                    absorbed: 0,
                                    willKo: true,
                                    type: undefined,
                                },
                            },
                        ],
                    },
                    "target-b": {
                        degreeOfSuccess: DegreeOfSuccess.FAILURE,
                        squaddieChanges: [
                            {
                                battleSquaddieId: {
                                    inBattleSquaddieId: 2,
                                    outOfBattleSquaddieId: "target-b",
                                },
                            },
                        ],
                    },
                },
            }

            const json = JSON.stringify(
                ResolvedActionService.serialize(original)
            )
            const loaded = ResolvedActionService.deserialize(
                JSON.parse(json) as SerializedResolvedAction
            )

            expect(loaded).toEqual(original)
        })
    })
})
