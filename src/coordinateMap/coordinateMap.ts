import { z } from "zod"
import {
    type SafeDeserializeResult,
    DataLoadService,
} from "../dataLoad/dataLoadService.js"
import type { InBattleSquaddieManager } from "../squaddie/inBattle/inBattleSquaddieManager.js"
import type { SquaddieMovementInfo } from "../squaddie/squaddieMovementInfo.js"
import {
    type CoordinateMovePath,
    CoordinateMovePathMoveType,
    CoordinateMovePathService,
} from "./path/path.js"
import {
    type OffsetCoordinate,
    OffsetCoordinateService,
} from "./offsetCoordinate.js"
import {
    CoordinateMapAStarAdapter,
    type CoordinateMapSearchLimits,
} from "./coordinateMapAStarAdapter.js"
import { AStarSearchService } from "../aStarSearch/aStarSearch.js"
import type { AStarGraph } from "../aStarSearch/aStarGraph.js"
import {
    type BattleSquaddieId,
    battleSquaddieIdSchema,
    BattleSquaddieIdService,
} from "../squaddie/inBattle/battleSquaddieId.js"
import { SquaddieIdConverterService } from "../squaddie/idConverterService.js"

export type OffsetMaybeOffmapCoordinate = {
    row: number | undefined
    col: number | undefined
}

export interface SquaddiePosition {
    battleSquaddieId: BattleSquaddieId
    coordinate: OffsetMaybeOffmapCoordinate
}

interface MapTile {
    row: number
    col: number
    movementCost?: number
    canStop: boolean
    battleSquaddieId?: BattleSquaddieId
}

export interface CoordinateMap {
    id: string
    coordinates: MapTile[][]
    coordinateBySquaddie: Map<string, OffsetMaybeOffmapCoordinate>
    coordinatesSquaddiesCannotStopOn: Set<string>
}

const mapTileSchema = z
    .object({
        row: z.number(),
        col: z.number(),
        movementCost: z.number().optional(),
        canStop: z.boolean(),
        battleSquaddieId: battleSquaddieIdSchema.optional(),
    })
    .strict()

const offsetMaybeOffmapCoordinateSchema = z.object({
    row: z.number().optional(),
    col: z.number().optional(),
})

export const coordinateMapSchema = z.object({
    id: z.string().min(1),
    coordinates: z.array(z.array(mapTileSchema)),
    coordinateBySquaddie: z.record(
        z.string(),
        offsetMaybeOffmapCoordinateSchema
    ),
    coordinatesSquaddiesCannotStopOn: z.array(z.string()),
})

export type SerializedCoordinateMap = z.infer<typeof coordinateMapSchema>

export const CoordinateMapService = {
    new: ({
        id,
        movementProperties,
    }: {
        id: string
        movementProperties: string[]
    }): CoordinateMap => {
        const mapTiles =
            convertMovementPropertiesIntoMapTiles(movementProperties)
        const coordinatesSquaddiesCannotStopOn: Set<string> =
            calculateCannotStopCoordinates(mapTiles)
        return {
            id,
            coordinates: mapTiles,
            coordinatesSquaddiesCannotStopOn,
            coordinateBySquaddie: new Map(),
        }
    },
    addSquaddie: ({
        map,
        battleSquaddieId,
        coordinate,
    }: {
        map: CoordinateMap
        battleSquaddieId: BattleSquaddieId
        coordinate: OffsetMaybeOffmapCoordinate
    }): CoordinateMap => {
        const copyMap = cloneCoordinateMap(map)
        const willMoveSquaddieOffMap =
            coordinate.row == undefined && coordinate.col == undefined
        const squaddieAtDestination =
            !willMoveSquaddieOffMap &&
            copyMap.coordinates[coordinate.row!][coordinate.col!]
                .battleSquaddieId
        if (
            squaddieAtDestination &&
            (squaddieAtDestination.outOfBattleSquaddieId !=
                battleSquaddieId.outOfBattleSquaddieId ||
                squaddieAtDestination.inBattleSquaddieId !=
                    battleSquaddieId.inBattleSquaddieId)
        ) {
            throw new Error(
                `[CoordinateMap.addSquaddie]: another squaddie is at (${coordinate.row}, ${coordinate.col}): ${squaddieAtDestination.outOfBattleSquaddieId} ${
                    squaddieAtDestination.inBattleSquaddieId
                }`
            )
        }

        const squaddieKey =
            SquaddieIdConverterService.squaddieIdToKey(battleSquaddieId)
        if (copyMap.coordinateBySquaddie.has(squaddieKey)) {
            const oldCoordinate = copyMap.coordinateBySquaddie.get(squaddieKey)!

            if (
                oldCoordinate.row != undefined &&
                oldCoordinate.col != undefined
            ) {
                copyMap.coordinates[oldCoordinate.row][
                    oldCoordinate.col
                ].battleSquaddieId = undefined
            }
            copyMap.coordinateBySquaddie.delete(squaddieKey)
        }

        copyMap.coordinateBySquaddie.set(squaddieKey, { ...coordinate })

        if (coordinate.row != undefined && coordinate.col != undefined)
            copyMap.coordinates[coordinate.row][
                coordinate.col
            ].battleSquaddieId = {
                ...battleSquaddieId,
            }
        return copyMap
    },
    getSquaddieCoordinate({
        map,
        battleSquaddieId,
    }: {
        map: CoordinateMap
        battleSquaddieId: BattleSquaddieId
    }): OffsetMaybeOffmapCoordinate | undefined {
        return map.coordinateBySquaddie.get(
            SquaddieIdConverterService.squaddieIdToKey(battleSquaddieId)
        )
    },
    getSquaddieAtCoordinate: ({
        map,
        coordinate,
    }: {
        map: CoordinateMap
        coordinate: OffsetCoordinate
    }): BattleSquaddieId | undefined => {
        const mapTile = map.coordinates[coordinate.row]?.[coordinate.col]
        if (mapTile == undefined) return undefined
        return mapTile.battleSquaddieId
    },
    removeSquaddie: ({
        map,
        battleSquaddieId,
    }: {
        map: CoordinateMap
        battleSquaddieId: BattleSquaddieId
    }): CoordinateMap => {
        const squaddieKey =
            SquaddieIdConverterService.squaddieIdToKey(battleSquaddieId)
        const squaddieCoordinateInfo = map.coordinateBySquaddie.get(squaddieKey)
        if (squaddieCoordinateInfo == undefined) return map

        const copyMap = cloneCoordinateMap(map)

        if (
            squaddieCoordinateInfo.row != undefined &&
            squaddieCoordinateInfo.col != undefined
        )
            copyMap.coordinates[squaddieCoordinateInfo.row][
                squaddieCoordinateInfo.col
            ].battleSquaddieId = undefined
        copyMap.coordinateBySquaddie.delete(squaddieKey)
        return copyMap
    },
    getAllSquaddieCoordinatesOnMap: (
        map: CoordinateMap
    ): SquaddiePosition[] => {
        const squaddiePositions: SquaddiePosition[] = []
        for (const [
            squaddieKey,
            coordinate,
        ] of map.coordinateBySquaddie.entries()) {
            squaddiePositions.push({
                battleSquaddieId:
                    SquaddieIdConverterService.keyToSquaddieId(squaddieKey),
                coordinate: { ...coordinate },
            })
        }
        return squaddiePositions
    },
    calculateRoute: ({
        map,
        battleSquaddieId,
        inBattleSquaddieManager,
        stopConditions,
        traversalOverrides,
    }: {
        map: CoordinateMap
        battleSquaddieId: BattleSquaddieId
        inBattleSquaddieManager: InBattleSquaddieManager
        stopConditions: {
            desiredDestination: { row: number; col: number } | undefined
        }[]
        traversalOverrides?: Partial<
            Omit<SquaddieMovementInfo, "movementPointsPerAction">
        >
    }): {
        expectedPath: CoordinateMovePath
    } => {
        const destinationRow = stopConditions[0].desiredDestination?.row ?? 0
        const destinationCol = stopConditions[0].desiredDestination?.col ?? 0

        const startCoordinate = CoordinateMapService.getSquaddieCoordinate({
            map,
            battleSquaddieId,
        })

        if (
            startCoordinate?.row == undefined ||
            startCoordinate?.col == undefined
        ) {
            return {
                expectedPath: createFallbackPath({
                    row: destinationRow,
                    col: destinationCol,
                }),
            }
        }

        const aStarPath = searchForPath({
            map,
            inBattleSquaddieManager,
            battleSquaddieId,
            start: {
                row: startCoordinate.row,
                col: startCoordinate.col,
            },
            destinationRow,
            destinationCol,
            traversalOverrides,
        })

        return {
            expectedPath:
                aStarPath ??
                createFallbackPath({
                    row: destinationRow,
                    col: destinationCol,
                }),
        }
    },
    getNumberOfRows: ({ map }: { map: CoordinateMap }): number =>
        getNumberOfRows({ map }),
    getNumberOfColumns: ({ map }: { map: CoordinateMap }): number =>
        getNumberOfColumns({ map }),
    getMoveCost: ({
        map,
        row,
        col,
    }: {
        map: CoordinateMap
        row: number
        col: number
    }): number | undefined => {
        throwIfMapIsUndefined(map, "getNumberOfColumns")
        throwIfCoordinateIsOffMap(map, row, col, "getNumberOfColumns")
        return map.coordinates[row][col].movementCost
    },
    isCoordinateOnMap: ({
        coordinate,
        map,
    }: {
        coordinate: OffsetCoordinate
        map: CoordinateMap
    }): boolean => {
        return (
            coordinate.row >= 0 &&
            coordinate.row < getNumberOfRows({ map }) &&
            coordinate.col >= 0 &&
            coordinate.col < getNumberOfColumns({ map })
        )
    },
    isAPit: ({
        map,
        coordinate,
    }: {
        map: CoordinateMap
        coordinate: OffsetCoordinate
    }): boolean => {
        throwIfMapIsUndefined(map, "isAPit")
        throwIfCoordinateIsOffMap(map, coordinate.row, coordinate.col, "isAPit")
        return (
            !map.coordinates[coordinate.row][coordinate.col].canStop &&
            map.coordinates[coordinate.row][coordinate.col].movementCost !=
                undefined
        )
    },
    isAWall: ({
        map,
        coordinate,
    }: {
        map: CoordinateMap
        coordinate: OffsetCoordinate
    }): boolean => {
        throwIfMapIsUndefined(map, "isAWall")
        throwIfCoordinateIsOffMap(
            map,
            coordinate.row,
            coordinate.col,
            "isAWall"
        )
        return (
            !map.coordinates[coordinate.row][coordinate.col].canStop &&
            map.coordinates[coordinate.row][coordinate.col].movementCost ==
                undefined
        )
    },
    canSquaddieStopAtCoordinate: ({
        map,
        coordinate,
        battleSquaddieId,
    }: {
        map: CoordinateMap
        coordinate: OffsetCoordinate
        battleSquaddieId?: BattleSquaddieId
    }): boolean => {
        if (!CoordinateMapService.isCoordinateOnMap({ coordinate, map }))
            return false

        const coordinateKey =
            OffsetCoordinateService.coordinateToKey(coordinate)
        if (map.coordinatesSquaddiesCannotStopOn.has(coordinateKey))
            return false

        const allSquaddiePositions =
            CoordinateMapService.getAllSquaddieCoordinatesOnMap(map)
        for (const squaddiePosition of allSquaddiePositions) {
            if (
                battleSquaddieId != undefined &&
                BattleSquaddieIdService.isSameSquaddie(
                    squaddiePosition.battleSquaddieId,
                    battleSquaddieId
                )
            )
                continue
            if (
                squaddiePosition.coordinate.row === coordinate.row &&
                squaddiePosition.coordinate.col === coordinate.col
            )
                return false
        }

        return true
    },
    serialize: (map: CoordinateMap): SerializedCoordinateMap => {
        const coordinateBySquaddie: {
            [squaddieKey: string]: OffsetMaybeOffmapCoordinate
        } = {}

        for (const [
            squaddieKey,
            coordinate,
        ] of map.coordinateBySquaddie.entries()) {
            coordinateBySquaddie[squaddieKey] = { ...coordinate }
        }

        return {
            id: map.id,
            coordinates: map.coordinates.map((row) =>
                row.map((mapTile) => cloneMapTile(mapTile))
            ),
            coordinateBySquaddie,
            coordinatesSquaddiesCannotStopOn: Array.from(
                map.coordinatesSquaddiesCannotStopOn
            ),
        }
    },
    safeDeserialize: (data: unknown): SafeDeserializeResult<CoordinateMap> =>
        DataLoadService.safeDeserializeWithSchema({
            schema: coordinateMapSchema,
            data,
            build: buildCoordinateMapFromSerialized,
        }),
    deserialize: (data: unknown): CoordinateMap =>
        DataLoadService.valueOrThrow({
            result: CoordinateMapService.safeDeserialize(data),
            callerName: "CoordinateMapService.deserialize",
        }),
    convertOffsetMaybeOffmapCoordinate: (
        maybeOffmap?: OffsetMaybeOffmapCoordinate
    ): OffsetCoordinate | undefined => {
        if (maybeOffmap?.row == undefined || maybeOffmap?.col == undefined) {
            return undefined
        }
        return {
            row: maybeOffmap.row,
            col: maybeOffmap.col,
        }
    },
}

const convertMovementPropertiesIntoMapTiles = (
    movementProperties: string[]
): MapTile[][] => {
    const mapTiles: MapTile[][] = []

    for (const [row, rowString] of movementProperties.entries()) {
        const mapTileRow: MapTile[] = []
        const coordinateChars = rowString
            .split(" ")
            .map((s) => s.trim())
            .filter(Boolean)
        for (const [col, char] of coordinateChars.entries()) {
            switch (char) {
                case "1":
                    mapTileRow.push({
                        row,
                        col,
                        movementCost: 1,
                        canStop: true,
                    })
                    break
                case "2":
                    mapTileRow.push({
                        row,
                        col,
                        movementCost: 2,
                        canStop: true,
                    })
                    break
                case "-":
                    mapTileRow.push({
                        row,
                        col,
                        movementCost: 1,
                        canStop: false,
                    })
                    break
                default:
                    mapTileRow.push({
                        row,
                        col,
                        movementCost: undefined,
                        canStop: false,
                    })
            }
        }
        mapTiles.push(mapTileRow)
    }

    let lengthOfLongestRow = Math.max(...mapTiles.map((row) => row.length))

    for (const [row, mapTileRow] of mapTiles.entries()) {
        while (mapTileRow.length < lengthOfLongestRow) {
            mapTileRow.push({
                row,
                col: mapTileRow.length,
                movementCost: undefined,
                canStop: false,
            })
        }
    }

    return mapTiles
}

const cloneCoordinateMap = (original: CoordinateMap): CoordinateMap => {
    const cloneCoordinatesSquaddiesCannotStopOn: Set<string> = new Set(
        original.coordinatesSquaddiesCannotStopOn
    )

    const cloneCoordinateBySquaddie: Map<string, OffsetMaybeOffmapCoordinate> =
        new Map()
    for (const [squaddieKey, coordinates] of original.coordinateBySquaddie) {
        cloneCoordinateBySquaddie.set(squaddieKey, { ...coordinates })
    }

    return {
        id: original.id,
        coordinates: original.coordinates.map((row) =>
            row.map((mapTile) => cloneMapTile(mapTile))
        ),
        coordinateBySquaddie: cloneCoordinateBySquaddie,
        coordinatesSquaddiesCannotStopOn: cloneCoordinatesSquaddiesCannotStopOn,
    }
}

const cloneMapTile = (original: MapTile): MapTile => {
    return {
        row: original.row,
        col: original.col,
        movementCost: original.movementCost,
        canStop: original.canStop,
        battleSquaddieId: original.battleSquaddieId
            ? { ...original.battleSquaddieId }
            : undefined,
    }
}

const throwIfMapIsUndefined = (path: CoordinateMap, callName: string) => {
    if (path == undefined)
        throw new Error(
            `[CoordinateMapService.${callName}]: Map must be defined`
        )
}

const throwIfCoordinateIsOffMap = (
    map: CoordinateMap,
    row: number,
    col: number,
    callName: string
) => {
    if (
        row < 0 ||
        row >= CoordinateMapService.getNumberOfRows({ map }) ||
        col < 0 ||
        col >= CoordinateMapService.getNumberOfColumns({ map })
    ) {
        throw new Error(
            `[CoordinatePathMapService.${callName}]: Coordinate (${row}, ${col}) is off map`
        )
    }
}

const getNumberOfRows = ({ map }: { map: CoordinateMap }): number => {
    throwIfMapIsUndefined(map, "getNumberOfRows")
    return map.coordinates.length
}

const getNumberOfColumns = ({ map }: { map: CoordinateMap }): number => {
    throwIfMapIsUndefined(map, "getNumberOfColumns")
    return map.coordinates[0].length
}

const createFallbackPath = ({
    row,
    col,
}: {
    row: number
    col: number
}): CoordinateMovePath => {
    return CoordinateMovePathService.new({
        steps: [
            {
                row,
                col,
                moveType: CoordinateMovePathMoveType.START,
                moveCost: 0,
            },
        ],
    })
}

const searchForPath = ({
    map,
    inBattleSquaddieManager,
    battleSquaddieId,
    start,
    destinationRow,
    destinationCol,
    traversalOverrides,
}: {
    map: CoordinateMap
    inBattleSquaddieManager: InBattleSquaddieManager
    battleSquaddieId: BattleSquaddieId
    start: OffsetCoordinate
    destinationRow: number
    destinationCol: number
    traversalOverrides?: Partial<
        Omit<SquaddieMovementInfo, "movementPointsPerAction">
    >
}): CoordinateMovePath | undefined => {
    let searchLimits: CoordinateMapSearchLimits | undefined
    try {
        searchLimits =
            CoordinateMapAStarAdapter.getCoordinateMapSearchLimitsFromSquaddie({
                manager: inBattleSquaddieManager,
                battleSquaddieId,
            })
    } catch {
        searchLimits = undefined
    }

    if (traversalOverrides != undefined) {
        searchLimits = {
            ...searchLimits,
            ...traversalOverrides,
        }
    }

    const adapter = new CoordinateMapAStarAdapter({
        map,
        searchLimits,
        inBattleSquaddieManager,
    })

    return AStarSearchService.search<
        OffsetCoordinate,
        CoordinateMovePath,
        AStarGraph<OffsetCoordinate, CoordinateMovePath>
    >({
        start,
        graph: adapter,
        stopCondition: (node: OffsetCoordinate) =>
            node.row === destinationRow && node.col === destinationCol,
    })
}

const calculateCannotStopCoordinates = (mapTiles: MapTile[][]): Set<string> => {
    const cannotStopCoordinates: Set<string> = new Set()
    for (const row of mapTiles) {
        for (const mapTile of row) {
            if (!mapTile.canStop) {
                cannotStopCoordinates.add(
                    OffsetCoordinateService.coordinateToKey(mapTile)
                )
            }
        }
    }
    return cannotStopCoordinates
}

const buildCoordinateMapFromSerialized = (
    serialized: SerializedCoordinateMap
): CoordinateMap => {
    const coordinateBySquaddie: Map<string, OffsetMaybeOffmapCoordinate> =
        new Map()

    for (const [squaddieKey, coordinate] of Object.entries(
        serialized.coordinateBySquaddie
    )) {
        coordinateBySquaddie.set(squaddieKey, {
            col: undefined,
            row: undefined,
            ...coordinate,
        })
    }

    return {
        id: serialized.id,
        coordinates: serialized.coordinates.map((row) =>
            row.map((mapTile) => cloneMapTile(mapTile))
        ),
        coordinateBySquaddie,
        coordinatesSquaddiesCannotStopOn: new Set(
            serialized.coordinatesSquaddiesCannotStopOn
        ),
    }
}
