import { describe, expect, it } from "vitest"
import { battleSquaddieIdSchema } from "./battleSquaddieId.js"

describe("battleSquaddieIdSchema", () => {
    describe("when both IDs are present", () => {
        it("accepts the ID", () => {
            expect(
                battleSquaddieIdSchema.safeParse({
                    inBattleSquaddieId: 0,
                    outOfBattleSquaddieId: "soldier",
                }).success
            ).toBe(true)
        })
    })

    describe("when the out-of-battle ID is empty", () => {
        it("rejects the ID", () => {
            expect(
                battleSquaddieIdSchema.safeParse({
                    inBattleSquaddieId: 0,
                    outOfBattleSquaddieId: "",
                }).success
            ).toBe(false)
        })
    })

    describe("when the in-battle ID is missing", () => {
        it("rejects the ID", () => {
            expect(
                battleSquaddieIdSchema.safeParse({
                    outOfBattleSquaddieId: "soldier",
                }).success
            ).toBe(false)
        })
    })
})
