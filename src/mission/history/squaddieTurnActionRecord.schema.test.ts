import { describe, expect, it } from "vitest"
import {
    type SerializedSquaddieTurnActionRecord,
    squaddieTurnActionRecordSchema,
} from "./squaddieTurnActionRecord.js"

describe("squaddieTurnActionRecordSchema", () => {
    const serializedRecordWithActor = (
        outOfBattleSquaddieId: string
    ): SerializedSquaddieTurnActionRecord => ({
        action: { id: "action" },
        squaddieChanges: [
            {
                battleSquaddieId: {
                    inBattleSquaddieId: 0,
                    outOfBattleSquaddieId: "soldier",
                },
                actionPoints: { spent: 1 },
            },
        ],
        actor: { inBattleSquaddieId: 0, outOfBattleSquaddieId },
    })

    describe("when the actor's out-of-battle ID is present", () => {
        it("accepts the record", () => {
            expect(
                squaddieTurnActionRecordSchema.safeParse(
                    serializedRecordWithActor("soldier")
                ).success
            ).toBe(true)
        })
    })

    describe("when the actor's out-of-battle ID is empty", () => {
        it("rejects the record", () => {
            expect(
                squaddieTurnActionRecordSchema.safeParse(
                    serializedRecordWithActor("")
                ).success
            ).toBe(false)
        })
    })

    describe("when a result stores its squaddie as separate in-battle and out-of-battle IDs", () => {
        it("rejects the record", () => {
            const recordInOldResultShape = {
                ...serializedRecordWithActor("soldier"),
                squaddieChanges: [
                    {
                        inBattleSquaddieId: 0,
                        outOfBattleSquaddieId: "soldier",
                        actionPoints: { spent: 1 },
                    },
                ],
            }

            expect(
                squaddieTurnActionRecordSchema.safeParse(recordInOldResultShape)
                    .success
            ).toBe(false)
        })
    })
})
