import { describe, expect, it } from "vitest"
import { type Squad, SquadService } from "./squad.js"
import { SquaddieRole } from "./roles.js"
import { SquaddieAffiliation } from "../affiliation/affiliation.js"
import type { BattleSquaddieId } from "../squaddie/inBattle/battleSquaddieId.js"

describe("SquadService.hasSquaddie", () => {
    const soldierId: BattleSquaddieId = {
        inBattleSquaddieId: 0,
        outOfBattleSquaddieId: "soldier",
    }
    const secondSoldierId: BattleSquaddieId = {
        inBattleSquaddieId: 1,
        outOfBattleSquaddieId: "soldier",
    }
    const archerId: BattleSquaddieId = {
        inBattleSquaddieId: 0,
        outOfBattleSquaddieId: "archer",
    }

    const squadWithSoldier = (): Squad =>
        SquadService.addOrUpdateSquaddie({
            squad: SquadService.new({
                id: "squad",
                affiliation: SquaddieAffiliation.PLAYER,
            }),
            battleSquaddieId: soldierId,
            role: SquaddieRole.NONE,
        })

    describe("when the squaddie is in the squad", () => {
        it("says the squad has the squaddie", () => {
            expect(
                SquadService.hasSquaddie({
                    squad: squadWithSoldier(),
                    battleSquaddieId: soldierId,
                })
            ).toBe(true)
        })
    })

    describe("when only another squaddie with the same out-of-battle ID is in the squad", () => {
        it("says the squad does not have the squaddie", () => {
            expect(
                SquadService.hasSquaddie({
                    squad: squadWithSoldier(),
                    battleSquaddieId: secondSoldierId,
                })
            ).toBe(false)
        })
    })

    describe("when no squaddie with that out-of-battle ID is in the squad", () => {
        it("says the squad does not have the squaddie", () => {
            expect(
                SquadService.hasSquaddie({
                    squad: squadWithSoldier(),
                    battleSquaddieId: archerId,
                })
            ).toBe(false)
        })
    })
})
