import { beforeEach, describe, expect, it } from "vitest"
import { SquaddieRole } from "./roles.js"
import { SquadCollectionService } from "./squadCollection.js"
import { SquadManager } from "./squadManager.js"
import { type Squad, SquadService } from "./squad.js"
import { SquaddieAffiliation } from "../affiliation/affiliation.js"
import type { BattleSquaddieId } from "../squaddie/inBattle/battleSquaddieId.js"

describe("Squad Manager", () => {
    const firstSoldierId: BattleSquaddieId = {
        inBattleSquaddieId: 0,
        outOfBattleSquaddieId: "soldier",
    }
    const secondSoldierId: BattleSquaddieId = {
        inBattleSquaddieId: 1,
        outOfBattleSquaddieId: "soldier",
    }
    let squadManager: SquadManager
    let squad: Squad

    beforeEach(() => {
        squadManager = new SquadManager(SquadCollectionService.new())
        squad = SquadService.new({
            id: "squad",
            affiliation: SquaddieAffiliation.PLAYER,
            squaddies: new Map([
                [
                    "soldier",
                    new Map([
                        [firstSoldierId.inBattleSquaddieId, SquaddieRole.NONE],
                        [secondSoldierId.inBattleSquaddieId, SquaddieRole.NONE],
                    ]),
                ],
            ]),
        })
        squadManager.addSquad(squad)
    })

    describe("when a squad is added", () => {
        it("returns that squad by its ID", () => {
            expect(squadManager.getSquad(squad.id)).toEqual(squad)
        })
    })

    describe("when one of two squaddies sharing an out-of-battle ID is removed", () => {
        beforeEach(() => {
            squadManager.removeSquaddie({
                squadId: squad.id,
                battleSquaddieId: firstSoldierId,
            })
        })

        it("no longer has the removed squaddie", () => {
            expect(
                squadManager.doesSquaddieExist({
                    squadId: squad.id,
                    battleSquaddieId: firstSoldierId,
                })
            ).toBe(false)
        })

        it("keeps the other squaddie", () => {
            expect(
                squadManager.doesSquaddieExist({
                    squadId: squad.id,
                    battleSquaddieId: secondSoldierId,
                })
            ).toBe(true)
        })
    })
})
