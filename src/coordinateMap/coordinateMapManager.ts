import { DataLoadService } from "../dataLoad/dataLoadService.js"
import {
    type DataLoadError,
    DataObjectType,
} from "../dataLoad/dataLoadError.js"
import type { BattleSquaddieId } from "../squaddie/inBattle/battleSquaddieId.js"
import {
    type CoordinateMapCollection,
    CoordinateMapCollectionService,
} from "./coordinateMapCollection.js"
import {
    type CoordinateMap,
    CoordinateMapService,
    type OffsetMaybeOffmapCoordinate,
    type SerializedCoordinateMap,
    type SquaddiePosition,
} from "./coordinateMap.js"
import type { OffsetCoordinate } from "./offsetCoordinate.js"

export class CoordinateMapCollectionManager {
    coordinateMapCollection?: CoordinateMapCollection

    constructor(coordinateMapCollection?: CoordinateMapCollection) {
        this.coordinateMapCollection = coordinateMapCollection
    }

    addOrUpdate({ map }: { map: CoordinateMap }) {
        this.throwIfCoordinateMapCollectionIsUndefined(this.addOrUpdate.name)
        this.coordinateMapCollection =
            CoordinateMapCollectionService.addOrUpdate({
                collection: this.coordinateMapCollection!,
                map,
            })
    }

    getMapDimensions(id: string): { width: number; height: number } {
        this.throwIfCoordinateMapCollectionWithMapIdIsUndefined(
            id,
            this.getMapDimensions.name
        )
        const coordinateMap = CoordinateMapCollectionService.get({
            collection: this.coordinateMapCollection!,
            id: id,
        })
        if (coordinateMap?.coordinates == undefined)
            throw new Error(
                `[CoordinateMapCollectionManager.getMapDimensions] mapId ${id} must have 1 row and at least one column`
            )
        return {
            width: coordinateMap.coordinates[0].length,
            height: coordinateMap.coordinates.length,
        }
    }

    getMovementPropertiesAtCoordinate({
        id,
        row,
        col,
    }: {
        id: string
        row: number
        col: number
    }): {
        movementCost: number | undefined
        canStop: boolean
    } {
        this.throwIfCoordinateMapCollectionWithMapIdIsUndefined(
            id,
            this.getMovementPropertiesAtCoordinate.name
        )
        const coordinateMap = CoordinateMapCollectionService.get({
            collection: this.coordinateMapCollection!,
            id,
        })
        if (coordinateMap?.coordinates[row]?.[col] == undefined) {
            return {
                movementCost: undefined,
                canStop: false,
            }
        }

        return {
            movementCost: coordinateMap.coordinates[row][col].movementCost,
            canStop: coordinateMap.coordinates[row][col].canStop,
        }
    }

    isCoordinateOnMap({
        id,
        row,
        col,
    }: {
        id: string
        row: number
        col: number
    }): boolean {
        this.throwIfCoordinateMapCollectionWithMapIdIsUndefined(
            id,
            this.isCoordinateOnMap.name
        )
        const coordinateMap = CoordinateMapCollectionService.get({
            collection: this.coordinateMapCollection!,
            id,
        })
        return coordinateMap?.coordinates[row]?.[col] != undefined
    }

    addSquaddie({
        mapId,
        battleSquaddieId,
        coordinate,
    }: {
        mapId: string
        battleSquaddieId: BattleSquaddieId
        coordinate: OffsetCoordinate | undefined
    }) {
        this.throwIfCoordinateMapCollectionWithMapIdIsUndefined(
            mapId,
            this.addSquaddie.name
        )
        const map = CoordinateMapCollectionService.get({
            collection: this.coordinateMapCollection!,
            id: mapId,
        })
        if (map == undefined) return

        this.coordinateMapCollection =
            CoordinateMapCollectionService.addOrUpdate({
                collection: this.coordinateMapCollection!,
                map: CoordinateMapService.addSquaddie({
                    map,
                    battleSquaddieId,
                    coordinate: coordinate ?? {
                        row: undefined,
                        col: undefined,
                    },
                }),
            })
    }

    moveSquaddie(param: {
        mapId: string
        battleSquaddieId: BattleSquaddieId
        coordinate: OffsetCoordinate | undefined
    }) {
        return this.addSquaddie(param)
    }

    getSquaddieCoordinate({
        mapId,
        battleSquaddieId,
    }: {
        mapId: string
        battleSquaddieId: BattleSquaddieId
    }): OffsetMaybeOffmapCoordinate | undefined {
        this.throwIfCoordinateMapCollectionWithMapIdIsUndefined(
            mapId,
            this.getSquaddieCoordinate.name
        )
        const map = CoordinateMapCollectionService.get({
            collection: this.coordinateMapCollection!,
            id: mapId,
        })
        if (map == undefined) return undefined
        return CoordinateMapService.getSquaddieCoordinate({
            map,
            battleSquaddieId,
        })
    }

    removeSquaddie({
        mapId,
        battleSquaddieId,
    }: {
        mapId: string
        battleSquaddieId: BattleSquaddieId
    }): void {
        this.throwIfCoordinateMapCollectionWithMapIdIsUndefined(
            mapId,
            this.removeSquaddie.name
        )
        const map = CoordinateMapCollectionService.get({
            collection: this.coordinateMapCollection!,
            id: mapId,
        })
        this.coordinateMapCollection =
            CoordinateMapCollectionService.addOrUpdate({
                collection: this.coordinateMapCollection!,
                map: CoordinateMapService.removeSquaddie({
                    map: map!,
                    battleSquaddieId,
                }),
            })
    }

    getSquaddieAtCoordinate({
        mapId,
        coordinate,
    }: {
        mapId: string
        coordinate: OffsetCoordinate
    }): BattleSquaddieId | undefined {
        this.throwIfCoordinateMapCollectionWithMapIdIsUndefined(
            mapId,
            this.getSquaddieAtCoordinate.name
        )
        const map = CoordinateMapCollectionService.get({
            collection: this.coordinateMapCollection!,
            id: mapId,
        })
        if (map == undefined) return undefined
        return CoordinateMapService.getSquaddieAtCoordinate({ map, coordinate })
    }

    getAllSquaddieCoordinatesOnMap(id: string): SquaddiePosition[] {
        this.throwIfCoordinateMapCollectionWithMapIdIsUndefined(
            id,
            this.getAllSquaddieCoordinatesOnMap.name
        )
        const map = CoordinateMapCollectionService.get({
            collection: this.coordinateMapCollection!,
            id: id,
        })
        if (map == undefined) return []
        return CoordinateMapService.getAllSquaddieCoordinatesOnMap(map)
    }

    getMapById(id: string): CoordinateMap {
        this.throwIfCoordinateMapCollectionWithMapIdIsUndefined(
            id,
            this.getMapById.name
        )

        return CoordinateMapCollectionService.get({
            collection: this.coordinateMapCollection!,
            id: id,
        })!
    }

    serialize(): SerializedCoordinateMap[] {
        this.throwIfCoordinateMapCollectionIsUndefined(this.serialize.name)
        return Array.from(this.coordinateMapCollection!.mapById.values()).map(
            (map) => CoordinateMapService.serialize(map)
        )
    }

    addMapsFromJson(data: unknown): DataLoadError[] {
        this.throwIfCoordinateMapCollectionIsUndefined(
            this.addMapsFromJson.name
        )
        const entries: unknown[] = Array.isArray(data) ? data : [data]
        const { deserializedEntries, errors } =
            DataLoadService.deserializeEntries({
                entries,
                dataObjectType: DataObjectType.COORDINATE_MAP,
                safeDeserialize: CoordinateMapService.safeDeserialize,
            })
        for (const coordinateMap of deserializedEntries) {
            this.addOrUpdate({ map: coordinateMap })
        }
        return errors
    }

    serializeMap(mapId: string): SerializedCoordinateMap {
        this.throwIfCoordinateMapCollectionIsUndefined(this.serializeMap.name)
        this.throwIfCoordinateMapCollectionWithMapIdIsUndefined(
            mapId,
            this.serializeMap.name
        )
        const map = this.getMapById(mapId)
        return CoordinateMapService.serialize(map)
    }

    deserializeMap(
        serializedCoordinateMap: SerializedCoordinateMap
    ): CoordinateMap {
        return CoordinateMapService.deserialize(serializedCoordinateMap)
    }

    private throwIfCoordinateMapCollectionWithMapIdIsUndefined(
        id: string,
        callName: string
    ) {
        if (
            !CoordinateMapCollectionService.has({
                collection: this.coordinateMapCollection!,
                id: id,
            })
        )
            throw new Error(
                `[CoordinateMapCollectionManager.${callName}]: mapId ${id} must be defined`
            )
    }

    private throwIfCoordinateMapCollectionIsUndefined(callName: string) {
        if (this.coordinateMapCollection == undefined)
            throw new Error(
                `[CoordinateMapCollectionManager.${callName}]: coordinateMapCollection must be defined`
            )
    }
}
