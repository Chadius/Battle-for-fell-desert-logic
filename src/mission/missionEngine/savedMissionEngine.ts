import { z } from "zod"
import {
    DataLoadService,
    ONLY_ENTRY_INDEX,
    type SafeDeserializeResult,
} from "../../dataLoad/dataLoadService.js"
import {
    type DataLoadError,
    DataObjectType,
    type TDataObjectType,
} from "../../dataLoad/dataLoadError.js"
import { type MissionState, MissionStateService } from "../missionState.js"
import {
    type InBattleSquaddieCollection,
    InBattleSquaddieCollectionService,
} from "../../squaddie/inBattle/inBattleSquaddieCollection.js"
import { CoordinateMapCollectionManager } from "../../coordinateMap/coordinateMapManager.js"
import { CoordinateMapCollectionService } from "../../coordinateMap/coordinateMapCollection.js"
import { SquaddieActionManager } from "../../squaddieAction/squaddieActionManager.js"
import { SquaddieActionCollectionService } from "../../squaddieAction/squaddieActionCollection.js"

export interface SavedMissionEngineParts {
    missionState: MissionState | undefined
    inBattleSquaddieCollection: InBattleSquaddieCollection | undefined
    coordinateMapCollectionManager: CoordinateMapCollectionManager | undefined
    squaddieActionManager: SquaddieActionManager | undefined
    readiedAction: unknown
    rollGeneratorQueue: number[]
    resolvedAction: unknown
    recentPhaseTransitions: string[]
    recentTransitionResults: unknown[]
}

export type SavedMissionEngineLoadResult =
    | { isValid: true; savedMissionEngineParts: SavedMissionEngineParts }
    | { isValid: false; loadErrors: DataLoadError[] }

const savedMissionEngineSchema = z.object({
    missionState: z.unknown().optional(),
    inBattleSquaddieCollection: z.unknown().optional(),
    coordinateMaps: z.array(z.unknown()).optional(),
    squaddieActions: z.array(z.unknown()).optional(),
    readiedAction: z.unknown().optional(),
    rollGeneratorQueue: z.array(z.number()).default([]),
    resolvedAction: z.unknown().optional(),
    recentPhaseTransitions: z.array(z.string()).default([]),
    recentTransitionResults: z.array(z.unknown()).default([]),
})

type SavedMissionEngine = z.infer<typeof savedMissionEngineSchema>

interface SavedPart<T> {
    value: T | undefined
    loadErrors: DataLoadError[]
}

export const SavedMissionEngineService = {
    safeDeserialize: (data: unknown): SavedMissionEngineLoadResult => {
        const savedMissionEngine = DataLoadService.deserializeEntry({
            entry: data,
            entryIndex: ONLY_ENTRY_INDEX,
            dataObjectType: DataObjectType.MISSION_ENGINE,
            safeDeserialize: safeDeserializeSavedMissionEngine,
        })
        if (!savedMissionEngine.isValid) {
            return { isValid: false, loadErrors: [savedMissionEngine.error] }
        }
        return deserializeSavedMissionEngineParts(savedMissionEngine.value)
    },
}

const safeDeserializeSavedMissionEngine = (
    data: unknown
): SafeDeserializeResult<SavedMissionEngine> =>
    DataLoadService.safeDeserializeWithSchema({
        schema: savedMissionEngineSchema,
        data,
        build: (savedMissionEngine) => savedMissionEngine,
    })

const deserializeSavedMissionEngineParts = (
    savedMissionEngine: SavedMissionEngine
): SavedMissionEngineLoadResult => {
    const savedMissionState = deserializeOptionalSavedEntry({
        entry: savedMissionEngine.missionState,
        dataObjectType: DataObjectType.MISSION_STATE,
        safeDeserialize: MissionStateService.safeDeserialize,
    })
    const savedInBattleSquaddieCollection = deserializeOptionalSavedEntry({
        entry: savedMissionEngine.inBattleSquaddieCollection,
        dataObjectType: DataObjectType.IN_BATTLE_SQUADDIE_COLLECTION,
        safeDeserialize: InBattleSquaddieCollectionService.safeDeserialize,
    })
    const savedCoordinateMapCollectionManager =
        deserializeSavedCoordinateMapCollectionManager(
            savedMissionEngine.coordinateMaps
        )
    const savedSquaddieActionManager = deserializeSavedSquaddieActionManager(
        savedMissionEngine.squaddieActions
    )

    const loadErrors = [
        ...savedMissionState.loadErrors,
        ...savedInBattleSquaddieCollection.loadErrors,
        ...savedCoordinateMapCollectionManager.loadErrors,
        ...savedSquaddieActionManager.loadErrors,
    ]
    if (loadErrors.length > 0) return { isValid: false, loadErrors }

    return {
        isValid: true,
        savedMissionEngineParts: {
            missionState: savedMissionState.value,
            inBattleSquaddieCollection: savedInBattleSquaddieCollection.value,
            coordinateMapCollectionManager:
                savedCoordinateMapCollectionManager.value,
            squaddieActionManager: savedSquaddieActionManager.value,
            readiedAction: savedMissionEngine.readiedAction,
            rollGeneratorQueue: savedMissionEngine.rollGeneratorQueue,
            resolvedAction: savedMissionEngine.resolvedAction,
            recentPhaseTransitions: savedMissionEngine.recentPhaseTransitions,
            recentTransitionResults: savedMissionEngine.recentTransitionResults,
        },
    }
}

const deserializeOptionalSavedEntry = <T>({
    entry,
    dataObjectType,
    safeDeserialize,
}: {
    entry: unknown
    dataObjectType: TDataObjectType
    safeDeserialize: (data: unknown) => SafeDeserializeResult<T>
}): SavedPart<T> => {
    if (entry == undefined) return { value: undefined, loadErrors: [] }
    const deserializedEntry = DataLoadService.deserializeEntry({
        entry,
        entryIndex: ONLY_ENTRY_INDEX,
        dataObjectType,
        safeDeserialize,
    })
    if (!deserializedEntry.isValid)
        return { value: undefined, loadErrors: [deserializedEntry.error] }
    return { value: deserializedEntry.value, loadErrors: [] }
}

const deserializeSavedCoordinateMapCollectionManager = (
    coordinateMaps: unknown[] | undefined
): SavedPart<CoordinateMapCollectionManager> => {
    if (coordinateMaps == undefined) return { value: undefined, loadErrors: [] }
    const coordinateMapCollectionManager = new CoordinateMapCollectionManager(
        CoordinateMapCollectionService.new()
    )
    return {
        value: coordinateMapCollectionManager,
        loadErrors:
            coordinateMapCollectionManager.addMapsFromJson(coordinateMaps),
    }
}

const deserializeSavedSquaddieActionManager = (
    squaddieActions: unknown[] | undefined
): SavedPart<SquaddieActionManager> => {
    if (squaddieActions == undefined)
        return { value: undefined, loadErrors: [] }
    const squaddieActionManager = new SquaddieActionManager(
        SquaddieActionCollectionService.new()
    )
    return {
        value: squaddieActionManager,
        loadErrors: squaddieActionManager.addActionsFromJson(squaddieActions),
    }
}
