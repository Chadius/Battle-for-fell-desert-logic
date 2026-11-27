import { beforeEach, describe, expect, it } from "vitest"
import { SquaddieRole } from "./roles.js"
import { SquadCollectionService } from "./squadCollection.js"
import { SquadManager } from "./squadManager.js"
import { SquadService } from "./squad.js"
import { SquaddieAffiliation } from "../affiliation/affiliation.js"
import type { BattleSquaddieId } from "../squaddie/inBattle/battleSquaddieId.js"

describe("SquadManager.addSquaddie", () => {
    const soldierId: BattleSquaddieId = {
        inBattleSquaddieId: 0,
        outOfBattleSquaddieId: "soldier",
    }
    const archerId: BattleSquaddieId = {
        inBattleSquaddieId: 1,
        outOfBattleSquaddieId: "archer",
    }
    let squadManager: SquadManager

    beforeEach(() => {
        squadManager = new SquadManager(SquadCollectionService.new())
        squadManager.addSquad(
            SquadService.new({
                id: "squad",
                affiliation: SquaddieAffiliation.PLAYER,
            })
        )
    })

    describe("when two new squaddies are added to an empty squad", () => {
        beforeEach(() => {
            squadManager.addSquaddie({
                squadId: "squad",
                battleSquaddieId: soldierId,
                role: SquaddieRole.NONE,
            })
            squadManager.addSquaddie({
                squadId: "squad",
                battleSquaddieId: archerId,
                role: SquaddieRole.NONE,
            })
        })

        it("keeps the first squaddie", () => {
            expect(
                squadManager.doesSquaddieExist({
                    squadId: "squad",
                    battleSquaddieId: soldierId,
                })
            ).toBe(true)
        })

        it("keeps the second squaddie", () => {
            expect(
                squadManager.doesSquaddieExist({
                    squadId: "squad",
                    battleSquaddieId: archerId,
                })
            ).toBe(true)
        })

        it("returns the squad member with the ID it was added with", () => {
            expect(
                squadManager.getSquaddie({
                    squadId: "squad",
                    battleSquaddieId: archerId,
                })
            ).toEqual({ battleSquaddieId: archerId, role: SquaddieRole.NONE })
        })
    })
})
