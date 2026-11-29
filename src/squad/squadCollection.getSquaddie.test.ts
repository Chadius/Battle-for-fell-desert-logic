import { describe, expect, it } from "vitest"
import {
    type SquadCollection,
    SquadCollectionService,
} from "./squadCollection.js"
import { SquadService } from "./squad.js"
import { SquaddieAffiliation } from "../affiliation/affiliation.js"
import type { BattleSquaddieId } from "../squaddie/inBattle/battleSquaddieId.js"

describe("SquadCollectionService.getSquaddie", () => {
    const soldierId: BattleSquaddieId = {
        inBattleSquaddieId: 0,
        outOfBattleSquaddieId: "soldier",
    }

    const collectionWithEmptySquad = (): SquadCollection =>
        SquadCollectionService.addOrUpdateSquad({
            collection: SquadCollectionService.new(),
            squad: SquadService.new({
                id: "squad",
                affiliation: SquaddieAffiliation.PLAYER,
            }),
        })

    describe("when the squad exists but the squaddie is not in it", () => {
        it("returns no squad member", () => {
            expect(
                SquadCollectionService.getSquaddie({
                    collection: collectionWithEmptySquad(),
                    squadId: "squad",
                    battleSquaddieId: soldierId,
                })
            ).toBeUndefined()
        })
    })
})
