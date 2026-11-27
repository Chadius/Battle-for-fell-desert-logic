import { describe, expect, it } from "vitest"
import {
    type BattleSquaddieId,
    BattleSquaddieIdService,
} from "./battleSquaddieId.js"

describe("BattleSquaddieIdService.isSameSquaddie", () => {
    const squaddie: BattleSquaddieId = {
        inBattleSquaddieId: 0,
        outOfBattleSquaddieId: "soldier",
    }

    describe("when two separate ID objects hold the same IDs", () => {
        it("reports they name the same squaddie", () => {
            expect(
                BattleSquaddieIdService.isSameSquaddie(squaddie, {
                    ...squaddie,
                })
            ).toBe(true)
        })
    })

    describe("when two squaddies share an out-of-battle definition but are different in battle", () => {
        it("reports they name different squaddies", () => {
            expect(
                BattleSquaddieIdService.isSameSquaddie(squaddie, {
                    ...squaddie,
                    inBattleSquaddieId: 1,
                })
            ).toBe(false)
        })
    })

    describe("when two squaddies share an in-battle ID but come from different definitions", () => {
        it("reports they name different squaddies", () => {
            expect(
                BattleSquaddieIdService.isSameSquaddie(squaddie, {
                    ...squaddie,
                    outOfBattleSquaddieId: "archer",
                })
            ).toBe(false)
        })
    })
})
