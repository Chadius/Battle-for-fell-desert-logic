import { type MissionState, MissionStateService } from "./missionState.js"
import { OutOfBattleSquaddieManager } from "../squaddie/outOfBattle/outOfBattleSquaddieManager.js"
import { OutOfBattleSquaddieCollectionService } from "../squaddie/outOfBattle/outOfBattleSquaddieCollection.js"
import { OutOfBattleSquaddieAttributeSheetCollectionService } from "../squaddie/outOfBattle/outOfBattleSquaddieAttributeSheetCollection.js"
import { SquaddieItemManager } from "../squaddieItem/squaddieItemManager.js"
import { SquaddieItemCollectionService } from "../squaddieItem/squaddieItemCollection.js"
import { CoordinateMapCollectionManager } from "../coordinateMap/coordinateMapManager.js"
import { CoordinateMapCollectionService } from "../coordinateMap/coordinateMapCollection.js"
import { SquaddieActionManager } from "../squaddieAction/squaddieActionManager.js"
import { SquaddieActionCollectionService } from "../squaddieAction/squaddieActionCollection.js"

type JsonEntriesExtraction =
    | { isValid: true; entries: unknown[] }
    | { isValid: false; shapeError: string }

export class MissionResourceLoader {
    outOfBattleSquaddieManager?: OutOfBattleSquaddieManager
    squaddieItemManager?: SquaddieItemManager
    coordinateMapCollectionManager?: CoordinateMapCollectionManager
    squaddieActionManager?: SquaddieActionManager
    missionState?: MissionState

    addSquaddiesFromJson(data: unknown): string[] {
        const outOfBattleSquaddieManager = (this.outOfBattleSquaddieManager ??=
            createOutOfBattleSquaddieManager())
        return addEntriesFromJson(data, (entries) =>
            outOfBattleSquaddieManager.addSquaddiesFromJson(entries)
        )
    }

    addAttributeSheetsFromJson(data: unknown): string[] {
        const outOfBattleSquaddieManager = (this.outOfBattleSquaddieManager ??=
            createOutOfBattleSquaddieManager())
        return addEntriesFromJson(data, (entries) =>
            outOfBattleSquaddieManager.addAttributeSheetsFromJson(entries)
        )
    }

    addItemsFromJson(data: unknown): string[] {
        const squaddieItemManager = (this.squaddieItemManager ??=
            new SquaddieItemManager(SquaddieItemCollectionService.new()))
        return addEntriesFromJson(data, (entries) =>
            squaddieItemManager.addItemsFromJson(entries)
        )
    }

    addMapsFromJson(data: unknown): string[] {
        const coordinateMapCollectionManager =
            (this.coordinateMapCollectionManager ??=
                new CoordinateMapCollectionManager(
                    CoordinateMapCollectionService.new()
                ))
        return addEntriesFromJson(data, (entries) =>
            coordinateMapCollectionManager.addMapsFromJson(entries)
        )
    }

    addActionsFromJson(data: unknown): string[] {
        const squaddieActionManager = (this.squaddieActionManager ??=
            new SquaddieActionManager(SquaddieActionCollectionService.new()))
        return addEntriesFromJson(data, (entries) =>
            squaddieActionManager.addActionsFromJson(entries)
        )
    }

    loadMissionStateFromJson(data: unknown): void {
        this.missionState = MissionStateService.deserialize(extractData(data))
    }

    validate(): { isValid: boolean; errors: string[] } {
        const errors: string[] = []
        if (this.missionState == undefined) {
            errors.push("missionState must be defined")
        }
        if (this.coordinateMapCollectionManager == undefined) {
            errors.push("coordinateMapCollectionManager must be defined")
        }
        if (this.squaddieActionManager == undefined) {
            errors.push("squaddieActionManager must be defined")
        }
        if (
            this.missionState != undefined &&
            this.coordinateMapCollectionManager != undefined
        ) {
            try {
                this.coordinateMapCollectionManager.getMapById(
                    this.missionState.mapId
                )
            } catch {
                errors.push(
                    `map "${this.missionState.mapId}" not found in coordinateMapCollectionManager`
                )
            }
        }
        return { isValid: errors.length === 0, errors }
    }

    static extractDataFromJson(input: unknown): unknown {
        return extractData(input)
    }
}

const createOutOfBattleSquaddieManager = (): OutOfBattleSquaddieManager =>
    new OutOfBattleSquaddieManager(
        OutOfBattleSquaddieCollectionService.new(),
        OutOfBattleSquaddieAttributeSheetCollectionService.new()
    )

const isObjectOrList = (input: unknown): input is object =>
    typeof input === "object" && input !== null

const extractData = (input: unknown): unknown => {
    if (isObjectOrList(input) && "createdAt" in input && "data" in input) {
        return input.data
    }
    return input
}

const describeJsonType = (input: unknown): string =>
    input === null ? "null" : typeof input

const extractEntries = (input: unknown): JsonEntriesExtraction => {
    const data = extractData(input)
    if (!isObjectOrList(data)) {
        return {
            isValid: false,
            shapeError: `expected an entry, a list of entries, or { createdAt, data } wrapping either; received ${describeJsonType(data)}`,
        }
    }
    return { isValid: true, entries: Array.isArray(data) ? data : [data] }
}

const addEntriesFromJson = (
    data: unknown,
    addEntries: (entries: unknown[]) => string[]
): string[] => {
    const extraction = extractEntries(data)
    return extraction.isValid
        ? addEntries(extraction.entries)
        : [extraction.shapeError]
}
