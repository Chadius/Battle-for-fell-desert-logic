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
        results: [
            {
                inBattleSquaddieId: 0,
                outOfBattleSquaddieId: "soldier",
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
})
