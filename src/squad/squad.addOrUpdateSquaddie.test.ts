import { describe, expect, it } from "vitest"
import { type Squad, SquadService } from "./squad.js"
import { SquaddieRole } from "./roles.js"
import { SquaddieAffiliation } from "../affiliation/affiliation.js"
import type { BattleSquaddieId } from "../squaddie/inBattle/battleSquaddieId.js"

describe("SquadService.addOrUpdateSquaddie", () => {
    const soldierId: BattleSquaddieId = {
        inBattleSquaddieId: 0,
        outOfBattleSquaddieId: "soldier",
    }

    const emptySquad = (): Squad =>
        SquadService.new({
            id: "squad",
            affiliation: SquaddieAffiliation.PLAYER,
        })

    describe("when the squaddie is not in the squad yet", () => {
        it("returns a squad that gives the squaddie its role", () => {
            const squad = SquadService.addOrUpdateSquaddie({
                squad: emptySquad(),
                battleSquaddieId: soldierId,
                role: SquaddieRole.NONE,
            })

            expect(
                SquadService.getSquaddieRole({
                    squad,
                    battleSquaddieId: soldierId,
                })
            ).toBe(SquaddieRole.NONE)
        })

        it("leaves the original squad without the squaddie", () => {
            const original = emptySquad()

            SquadService.addOrUpdateSquaddie({
                squad: original,
                battleSquaddieId: soldierId,
                role: SquaddieRole.NONE,
            })

            expect(() =>
                SquadService.getSquaddieRole({
                    squad: original,
                    battleSquaddieId: soldierId,
                })
            ).toThrow()
        })
    })
})
