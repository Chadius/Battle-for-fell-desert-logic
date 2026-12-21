import { beforeEach, describe, expect, it } from "vitest"
import { CoordinateMapService } from "../coordinateMap/coordinateMap.js"
import type { AStarGraph } from "./aStarGraph.js"
import { AStarSearchService } from "./aStarSearch.js"
import {
    type CoordinateMovePath,
    CoordinateMovePathMoveType,
    CoordinateMovePathService,
} from "../coordinateMap/path/path.js"
import { CoordinateMapAStarAdapter } from "../coordinateMap/coordinateMapAStarAdapter.js"
import type { OffsetCoordinate } from "../coordinateMap/offsetCoordinate.js"

describe("A* Search", () => {
    let graph: CoordinateMapAStarAdapter

    describe("Simple path test", () => {
        beforeEach(() => {
            const map = CoordinateMapService.new({
                id: "map",
                movementProperties: ["1 x 1 ", " x x x ", "1 1 1 "],
            })
            graph = new CoordinateMapAStarAdapter({ map: map })
        })

        it("finds path from start to goal", () => {
            const path = AStarSearchService.search<
                OffsetCoordinate,
                CoordinateMovePath,
                AStarGraph<OffsetCoordinate, CoordinateMovePath>
            >({
                start: {
                    row: 2,
                    col: 0,
                },
                graph,
                stopCondition: (c: OffsetCoordinate) =>
                    c.row == 2 && c.col == 2,
            })
            expect(path!.steps).toEqual([
                expect.objectContaining({
                    row: 2,
                    col: 0,
                    moveType: CoordinateMovePathMoveType.START,
                }),
                expect.objectContaining({
                    row: 2,
                    col: 1,
                    moveType: CoordinateMovePathMoveType.WALK,
                }),
                expect.objectContaining({
                    row: 2,
                    col: 2,
                    moveType: CoordinateMovePathMoveType.WALK,
                }),
            ])
            expect(CoordinateMovePathService.getTotalMoveCost(path!)).toEqual(2)
        })
    })
})
