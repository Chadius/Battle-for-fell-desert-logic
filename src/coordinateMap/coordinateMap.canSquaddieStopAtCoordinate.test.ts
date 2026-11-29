import { describe, expect, it } from "vitest"
import { type CoordinateMap, CoordinateMapService } from "./coordinateMap.js"
import type { BattleSquaddieId } from "../squaddie/inBattle/battleSquaddieId.js"

describe("CoordinateMapService.canSquaddieStopAtCoordinate", () => {
    const soldier: BattleSquaddieId = {
        inBattleSquaddieId: 0,
        outOfBattleSquaddieId: "soldier",
    }
    const archer: BattleSquaddieId = {
        inBattleSquaddieId: 1,
        outOfBattleSquaddieId: "archer",
    }
    const soldierTile = { row: 0, col: 0 }
    const emptyTile = { row: 0, col: 1 }

    const mapWithSoldier = (): CoordinateMap =>
        CoordinateMapService.addSquaddie({
            map: CoordinateMapService.new({
                id: "map",
                movementProperties: ["1 1 "],
            }),
            battleSquaddieId: soldier,
            coordinate: soldierTile,
        })

    describe("when the squaddie asks about the tile it already stands on", () => {
        it("lets it stop there", () => {
            expect(
                CoordinateMapService.canSquaddieStopAtCoordinate({
                    map: mapWithSoldier(),
                    coordinate: soldierTile,
                    battleSquaddieId: { ...soldier },
                })
            ).toBe(true)
        })
    })

    describe("when another squaddie stands on the tile", () => {
        it("does not let the squaddie stop there", () => {
            expect(
                CoordinateMapService.canSquaddieStopAtCoordinate({
                    map: mapWithSoldier(),
                    coordinate: soldierTile,
                    battleSquaddieId: archer,
                })
            ).toBe(false)
        })
    })

    describe("when no squaddie is named and the tile is occupied", () => {
        it("reports the tile as blocked", () => {
            expect(
                CoordinateMapService.canSquaddieStopAtCoordinate({
                    map: mapWithSoldier(),
                    coordinate: soldierTile,
                })
            ).toBe(false)
        })
    })

    describe("when the tile is empty", () => {
        it("lets the squaddie stop there", () => {
            expect(
                CoordinateMapService.canSquaddieStopAtCoordinate({
                    map: mapWithSoldier(),
                    coordinate: emptyTile,
                    battleSquaddieId: archer,
                })
            ).toBe(true)
        })
    })
})
