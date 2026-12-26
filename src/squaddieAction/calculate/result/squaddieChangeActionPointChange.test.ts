import { describe, expect, it } from "vitest"
import { type SquaddieChange, SquaddieChangeService } from "./squaddieChange.js"

describe("SquaddieChangeService.calculateActionPointChangeForSquaddie", () => {
    const actor = { inBattleSquaddieId: 0, outOfBattleSquaddieId: "actor" }
    const ally = { inBattleSquaddieId: 1, outOfBattleSquaddieId: "ally" }

    describe("when the squaddie spends action points in several results, like an action cost plus a move", () => {
        const results: SquaddieChange[] = [
            { battleSquaddieId: actor, actionPoints: { spent: 1 } },
            {
                battleSquaddieId: actor,
                movement: { expectedPath: { steps: [] } },
                actionPoints: { spent: 2 },
            },
        ]

        it("loses the total spent", () => {
            expect(
                SquaddieChangeService.calculateActionPointChangeForSquaddie(
                    results,
                    actor
                )
            ).toBe(-3)
        })
    })

    describe("when the squaddie spends action points and has some restored", () => {
        const results: SquaddieChange[] = [
            { battleSquaddieId: actor, actionPoints: { spent: 1 } },
            {
                battleSquaddieId: actor,
                actionPoints: { spent: 0, restore: { net: 2, raw: 3 } },
            },
        ]

        it("gains the net restored minus the spent", () => {
            expect(
                SquaddieChangeService.calculateActionPointChangeForSquaddie(
                    results,
                    actor
                )
            ).toBe(1)
        })
    })

    describe("when another squaddie spends or regains action points", () => {
        const results: SquaddieChange[] = [
            { battleSquaddieId: actor, actionPoints: { spent: 1 } },
            {
                battleSquaddieId: ally,
                actionPoints: { spent: 0, restore: { net: 2, raw: 2 } },
            },
        ]

        it("does not count them toward this squaddie", () => {
            expect(
                SquaddieChangeService.calculateActionPointChangeForSquaddie(
                    results,
                    actor
                )
            ).toBe(-1)
        })
    })
})
