import { describe, expect, it } from "vitest"
import {
    CoordinateMapService,
    type SerializedCoordinateMap,
} from "./coordinateMap.js"

describe("CoordinateMapService.deserialize with a squaddie on the map", () => {
    const squaddieTile = { row: 0, col: 0 }

    const serializedMapWithSquaddie = (
        outOfBattleSquaddieId: string
    ): SerializedCoordinateMap => {
        const map = CoordinateMapService.addSquaddie({
            map: CoordinateMapService.new({
                id: "map",
                movementProperties: ["1 1 "],
            }),
            battleSquaddieId: { inBattleSquaddieId: 0, outOfBattleSquaddieId },
            coordinate: squaddieTile,
        })
        return CoordinateMapService.serialize(map)
    }

    describe("when the squaddie's out-of-battle ID is present", () => {
        it("loads the map with the squaddie where it was placed", () => {
            const map = CoordinateMapService.deserialize(
                serializedMapWithSquaddie("soldier")
            )

            expect(
                CoordinateMapService.getSquaddieAtCoordinate({
                    map,
                    coordinate: squaddieTile,
                })
            ).toEqual({
                inBattleSquaddieId: 0,
                outOfBattleSquaddieId: "soldier",
            })
        })
    })

    describe("when the squaddie's out-of-battle ID is empty", () => {
        it("refuses to load the map", () => {
            expect(() =>
                CoordinateMapService.deserialize(serializedMapWithSquaddie(""))
            ).toThrow("outOfBattleSquaddieId")
        })
    })
})
