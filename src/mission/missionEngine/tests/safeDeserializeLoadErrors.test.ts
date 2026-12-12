import { beforeEach, describe, expect, it } from "vitest"
import {
    MissionEngine,
    type MissionEngineSafeDeserializeResult,
    type SerializedMissionEngine,
} from "../missionEngine.js"
import { MissionEngineTestHarness } from "../../../testUtils/mission/missionEngineTestHarness.js"
import type { OutOfBattleSquaddieManager } from "../../../squaddie/outOfBattle/outOfBattleSquaddieManager.js"
import {
    DataLoadErrorReason,
    DataObjectType,
    type TDataObjectType,
} from "../../../dataLoad/dataLoadError.js"

describe("MissionEngine.safeDeserialize with a broken save", () => {
    let outOfBattleSquaddieManager: OutOfBattleSquaddieManager
    let save: SerializedMissionEngine

    function loadSave(data: unknown): MissionEngineSafeDeserializeResult {
        return MissionEngine.safeDeserialize(data, outOfBattleSquaddieManager)
    }

    function loadErrorTypes(
        result: MissionEngineSafeDeserializeResult
    ): TDataObjectType[] {
        if (result.isValid)
            throw new Error("The broken save loaded as a valid mission engine")
        return result.loadErrors.map((loadError) => loadError.dataObjectType)
    }

    function missionStateWithMapIdThatIsNotText(): object {
        return { missionState: { ...save.missionState, mapId: 5 } }
    }

    function inBattleSquaddiesThatAreNotGroupedById(): object {
        return { inBattleSquaddieCollection: { byOutOfBattleSquaddieId: 5 } }
    }

    function mapsWithOneMissingEverythingButItsId(mapId: string): object {
        return { coordinateMaps: [...save.coordinateMaps!, { id: mapId }] }
    }

    function actionsWithOneMissingEverythingButItsId(actionId: string): object {
        return { squaddieActions: [...save.squaddieActions!, { id: actionId }] }
    }

    beforeEach(() => {
        const harness = new MissionEngineTestHarness()
        outOfBattleSquaddieManager =
            harness.missionManager!.inBattleSquaddieManager!
                .outOfBattleSquaddieManager!
        save = harness.serialize()
    })

    describe("when the save is not an object", () => {
        it("reports the save itself as invalid", () => {
            expect(loadSave("not-a-save")).toMatchObject({
                isValid: false,
                loadErrors: [
                    {
                        reason: DataLoadErrorReason.ENTRY_IS_INVALID,
                        dataObjectType: DataObjectType.MISSION_ENGINE,
                    },
                ],
            })
        })
    })

    describe("when the mission state is invalid", () => {
        it("names the mission state", () => {
            const result = loadSave({
                ...save,
                ...missionStateWithMapIdThatIsNotText(),
            })

            expect(result).toMatchObject({
                isValid: false,
                loadErrors: [
                    {
                        reason: DataLoadErrorReason.ENTRY_IS_INVALID,
                        dataObjectType: DataObjectType.MISSION_STATE,
                        entryId: save.missionState!.id,
                    },
                ],
            })
        })
    })

    describe("when the in-battle squaddies are invalid", () => {
        it("names the in-battle squaddie collection", () => {
            const result = loadSave({
                ...save,
                ...inBattleSquaddiesThatAreNotGroupedById(),
            })

            expect(result).toMatchObject({
                isValid: false,
                loadErrors: [
                    {
                        reason: DataLoadErrorReason.ENTRY_IS_INVALID,
                        dataObjectType:
                            DataObjectType.IN_BATTLE_SQUADDIE_COLLECTION,
                    },
                ],
            })
        })
    })

    describe("when one coordinate map is invalid", () => {
        it("names the map instead of dropping it", () => {
            const result = loadSave({
                ...save,
                ...mapsWithOneMissingEverythingButItsId("broken-map"),
            })

            expect(result).toMatchObject({
                isValid: false,
                loadErrors: [
                    {
                        reason: DataLoadErrorReason.ENTRY_IS_INVALID,
                        dataObjectType: DataObjectType.COORDINATE_MAP,
                        entryId: "broken-map",
                    },
                ],
            })
        })
    })

    describe("when one squaddie action is invalid", () => {
        it("names the action instead of dropping it", () => {
            const result = loadSave({
                ...save,
                ...actionsWithOneMissingEverythingButItsId("broken-action"),
            })

            expect(result).toMatchObject({
                isValid: false,
                loadErrors: [
                    {
                        reason: DataLoadErrorReason.ENTRY_IS_INVALID,
                        dataObjectType: DataObjectType.SQUADDIE_ACTION,
                        entryId: "broken-action",
                    },
                ],
            })
        })
    })

    describe("when several parts are invalid", () => {
        it("reports each of them once", () => {
            const result = loadSave({
                ...save,
                ...missionStateWithMapIdThatIsNotText(),
                ...mapsWithOneMissingEverythingButItsId("broken-map"),
                ...actionsWithOneMissingEverythingButItsId("broken-action"),
            })

            expect(loadErrorTypes(result).sort()).toEqual(
                [
                    DataObjectType.MISSION_STATE,
                    DataObjectType.COORDINATE_MAP,
                    DataObjectType.SQUADDIE_ACTION,
                ].sort()
            )
        })
    })
})
