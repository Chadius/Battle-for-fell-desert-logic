import { describe, expect, it } from "vitest"
import { type SquaddieChange, SquaddieChangeService } from "./squaddieChange.js"

describe("SquaddieChangeService.battleSquaddieIds", () => {
    const mover = { inBattleSquaddieId: 0, outOfBattleSquaddieId: "mover" }
    const target = { inBattleSquaddieId: 1, outOfBattleSquaddieId: "target" }

    describe("when a squaddie has several results, like a move spending AP and moving them", () => {
        const results: SquaddieChange[] = [
            { battleSquaddieId: mover, actionPoints: { spent: 1 } },
            {
                battleSquaddieId: mover,
                movement: { expectedPath: { steps: [] } },
            },
        ]

        it("lists that squaddie once", () => {
            expect(SquaddieChangeService.battleSquaddieIds(results)).toEqual([
                mover,
            ])
        })
    })

    describe("when the results cover different squaddies", () => {
        const results: SquaddieChange[] = [
            { battleSquaddieId: mover, actionPoints: { spent: 1 } },
            { battleSquaddieId: target, healing: { net: 2, raw: 2 } },
        ]

        it("lists each squaddie", () => {
            expect(SquaddieChangeService.battleSquaddieIds(results)).toEqual([
                mover,
                target,
            ])
        })
    })
})
