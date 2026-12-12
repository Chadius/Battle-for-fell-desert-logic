import {
    type DataLoadError,
    DataLoadErrorReason,
    DataObjectType,
    ReceivedJsonType,
    type TDataObjectType,
    type TReceivedJsonType,
} from "../dataLoad/dataLoadError.js"
import {
    DataLoadService,
    ONLY_ENTRY_INDEX,
} from "../dataLoad/dataLoadService.js"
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
    | { isValid: false; receivedJsonType: TReceivedJsonType }

export class MissionResourceLoader {
    outOfBattleSquaddieManager?: OutOfBattleSquaddieManager
    squaddieItemManager?: SquaddieItemManager
    coordinateMapCollectionManager?: CoordinateMapCollectionManager
    squaddieActionManager?: SquaddieActionManager
    missionState?: MissionState

    addSquaddiesFromJson(data: unknown): DataLoadError[] {
        const outOfBattleSquaddieManager = (this.outOfBattleSquaddieManager ??=
            createOutOfBattleSquaddieManager())
        return addEntriesFromJson({
            data,
            dataObjectType: DataObjectType.OUT_OF_BATTLE_SQUADDIE,
            addEntries: (entries) =>
                outOfBattleSquaddieManager.addSquaddiesFromJson(entries),
        })
    }

    addAttributeSheetsFromJson(data: unknown): DataLoadError[] {
        const outOfBattleSquaddieManager = (this.outOfBattleSquaddieManager ??=
            createOutOfBattleSquaddieManager())
        return addEntriesFromJson({
            data,
            dataObjectType:
                DataObjectType.OUT_OF_BATTLE_SQUADDIE_ATTRIBUTE_SHEET,
            addEntries: (entries) =>
                outOfBattleSquaddieManager.addAttributeSheetsFromJson(entries),
        })
    }

    addItemsFromJson(data: unknown): DataLoadError[] {
        const squaddieItemManager = (this.squaddieItemManager ??=
            new SquaddieItemManager(SquaddieItemCollectionService.new()))
        return addEntriesFromJson({
            data,
            dataObjectType: DataObjectType.SQUADDIE_ITEM,
            addEntries: (entries) =>
                squaddieItemManager.addItemsFromJson(entries),
        })
    }

    addMapsFromJson(data: unknown): DataLoadError[] {
        const coordinateMapCollectionManager =
            (this.coordinateMapCollectionManager ??=
                new CoordinateMapCollectionManager(
                    CoordinateMapCollectionService.new()
                ))
        return addEntriesFromJson({
            data,
            dataObjectType: DataObjectType.COORDINATE_MAP,
            addEntries: (entries) =>
                coordinateMapCollectionManager.addMapsFromJson(entries),
        })
    }

    addActionsFromJson(data: unknown): DataLoadError[] {
        const squaddieActionManager = (this.squaddieActionManager ??=
            new SquaddieActionManager(SquaddieActionCollectionService.new()))
        return addEntriesFromJson({
            data,
            dataObjectType: DataObjectType.SQUADDIE_ACTION,
            addEntries: (entries) =>
                squaddieActionManager.addActionsFromJson(entries),
        })
    }

    loadMissionStateFromJson(data: unknown): DataLoadError[] {
        const missionStateData = extractData(data)
        if (!isObjectOrList(missionStateData)) {
            return [
                sectionIsNotAnEntryOrListError({
                    dataObjectType: DataObjectType.MISSION_STATE,
                    receivedJsonType: describeJsonType(missionStateData),
                }),
            ]
        }
        const deserializedEntry = DataLoadService.deserializeEntry({
            entry: missionStateData,
            entryIndex: ONLY_ENTRY_INDEX,
            dataObjectType: DataObjectType.MISSION_STATE,
            safeDeserialize: MissionStateService.safeDeserialize,
        })
        if (!deserializedEntry.isValid) return [deserializedEntry.error]
        this.missionState = deserializedEntry.value
        return []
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

    static extractEntriesFromJson(input: unknown): unknown[] {
        const extraction = extractEntries(input)
        return extraction.isValid ? extraction.entries : []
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

const receivedJsonTypeByTypeof: Partial<Record<string, TReceivedJsonType>> = {
    undefined: ReceivedJsonType.UNDEFINED,
    string: ReceivedJsonType.STRING,
    number: ReceivedJsonType.NUMBER,
    boolean: ReceivedJsonType.BOOLEAN,
}

const describeJsonType = (input: unknown): TReceivedJsonType => {
    if (input === null) return ReceivedJsonType.NULL
    return (
        receivedJsonTypeByTypeof[typeof input] ??
        ReceivedJsonType.NOT_A_JSON_VALUE
    )
}

const extractEntries = (input: unknown): JsonEntriesExtraction => {
    const data = extractData(input)
    if (!isObjectOrList(data)) {
        return { isValid: false, receivedJsonType: describeJsonType(data) }
    }
    return { isValid: true, entries: Array.isArray(data) ? data : [data] }
}

const addEntriesFromJson = ({
    data,
    dataObjectType,
    addEntries,
}: {
    data: unknown
    dataObjectType: TDataObjectType
    addEntries: (entries: unknown[]) => DataLoadError[]
}): DataLoadError[] => {
    const extraction = extractEntries(data)
    if (extraction.isValid) return addEntries(extraction.entries)
    return [
        sectionIsNotAnEntryOrListError({
            dataObjectType,
            receivedJsonType: extraction.receivedJsonType,
        }),
    ]
}

const sectionIsNotAnEntryOrListError = ({
    dataObjectType,
    receivedJsonType,
}: {
    dataObjectType: TDataObjectType
    receivedJsonType: TReceivedJsonType
}): DataLoadError => ({
    reason: DataLoadErrorReason.SECTION_IS_NOT_AN_ENTRY_OR_LIST,
    dataObjectType,
    receivedJsonType,
})
