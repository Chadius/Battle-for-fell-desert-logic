import { beforeEach, describe, expect, it } from "vitest"
import { MissionEngine } from "../missionEngine.js"
import {
    MissionEngineTestHarness,
    MissionEngineTestHarnessIds,
} from "../../../testUtils/mission/missionEngineTestHarness.js"
import {
    DataLoadErrorReason,
    DataObjectType,
    ReceivedJsonType,
} from "../../../dataLoad/dataLoadError.js"
import {
    type MissionJsonData,
    type MissionLoadResult,
    MissionDataSource,
    type TMissionDataSource,
} from "../../missionJsonLoad.js"

const validMissionJsonData = (): MissionJsonData => ({
    squaddies: MissionEngineTestHarness.serializeSquaddies(),
    attributeSheets: MissionEngineTestHarness.serializeAttributeSheets(),
    maps: MissionEngineTestHarness.serializeMaps(),
    actions: MissionEngineTestHarness.serializeActions(),
    missionState: MissionEngineTestHarness.serializeMissionState(),
})

const brokenSquaddieId = "broken-squaddie"
const brokenActionId = "broken-action"

const squaddiesWithBrokenEntry = () => [
    ...MissionEngineTestHarness.serializeSquaddies(),
    { id: brokenSquaddieId },
]

const expectedBrokenSquaddieError = (dataSource: TMissionDataSource) =>
    expect.objectContaining({
        dataSource,
        reason: DataLoadErrorReason.ENTRY_IS_INVALID,
        dataObjectType: DataObjectType.OUT_OF_BATTLE_SQUADDIE,
        entryIndex: MissionEngineTestHarness.serializeSquaddies().length,
        entryId: brokenSquaddieId,
    })

describe("MissionEngine.loadMissionFromJson when an entry fails to load", () => {
    describe("when a mission squaddie is invalid", () => {
        let engine: MissionEngine
        let result: MissionLoadResult

        beforeEach(() => {
            engine = new MissionEngine()
            result = engine.loadMissionFromJson({
                ...validMissionJsonData(),
                squaddies: squaddiesWithBrokenEntry(),
            })
        })

        it("reports the squaddie by data source, object type, position and id", () => {
            expect(result).toEqual({
                isValid: false,
                loadErrors: [
                    expectedBrokenSquaddieError(MissionDataSource.MISSION),
                ],
            })
        })

        it("finalizing afterwards does not start the mission from the valid entries", () => {
            expect(engine.finalizeLoadingMission()).toEqual({
                isValid: false,
                missionFileErrors: expect.any(Array),
            })
        })
    })

    describe("when an entry fails to load and the mission state names a missing map", () => {
        it("reports only the load error, without validating", () => {
            const result = new MissionEngine().loadMissionFromJson({
                ...validMissionJsonData(),
                squaddies: squaddiesWithBrokenEntry(),
                missionState: {
                    ...MissionEngineTestHarness.serializeMissionState(),
                    mapId: "nonexistent-map",
                },
            })

            expect(result).toEqual({
                isValid: false,
                loadErrors: [
                    expectedBrokenSquaddieError(MissionDataSource.MISSION),
                ],
            })
        })
    })

    describe("when a campaign squaddie is invalid", () => {
        it("reports the squaddie as campaign data", () => {
            const result = new MissionEngine().loadMissionFromJson({
                ...validMissionJsonData(),
                campaignData: { squaddies: squaddiesWithBrokenEntry() },
            })

            expect(result).toEqual({
                isValid: false,
                loadErrors: [
                    expectedBrokenSquaddieError(MissionDataSource.CAMPAIGN),
                ],
            })
        })
    })

    describe("when both the campaign and the mission have invalid entries", () => {
        it("reports every invalid entry", () => {
            const result = new MissionEngine().loadMissionFromJson({
                ...validMissionJsonData(),
                actions: [
                    ...MissionEngineTestHarness.serializeActions(),
                    { id: brokenActionId },
                ],
                campaignData: { squaddies: squaddiesWithBrokenEntry() },
            })

            expect(result).toEqual({
                isValid: false,
                loadErrors: expect.arrayContaining([
                    expectedBrokenSquaddieError(MissionDataSource.CAMPAIGN),
                    expect.objectContaining({
                        dataSource: MissionDataSource.MISSION,
                        dataObjectType: DataObjectType.SQUADDIE_ACTION,
                        entryId: brokenActionId,
                    }),
                ]),
            })
            expect(result).toHaveProperty("loadErrors.length", 2)
        })
    })

    describe("when the mission's copy of a campaign action is invalid", () => {
        it("reports the action without warning that the mission's copy will be used", () => {
            const collidingActionId =
                MissionEngineTestHarnessIds.lini.scimitarActionId
            const result = new MissionEngine().loadMissionFromJson({
                ...validMissionJsonData(),
                actions: [
                    ...MissionEngineTestHarness.serializeActions().filter(
                        (action) => action.id !== collidingActionId
                    ),
                    { id: collidingActionId },
                ],
                campaignData: {
                    actions: [
                        MissionEngineTestHarness.serializedAction(
                            collidingActionId
                        ),
                    ],
                },
            })

            expect(result).toEqual({
                isValid: false,
                loadErrors: [
                    expect.objectContaining({
                        dataSource: MissionDataSource.MISSION,
                        dataObjectType: DataObjectType.SQUADDIE_ACTION,
                        entryId: collidingActionId,
                    }),
                ],
            })
        })
    })
})

describe("MissionEngine.loadMissionFromJson when the mission state fails to load", () => {
    describe("when a mission state field has the wrong type", () => {
        it("reports the field on the mission state", () => {
            const result = new MissionEngine().loadMissionFromJson({
                ...validMissionJsonData(),
                missionState: {
                    ...MissionEngineTestHarness.serializeMissionState(),
                    mapId: 7,
                },
            })

            expect(result).toEqual({
                isValid: false,
                loadErrors: [
                    expect.objectContaining({
                        dataSource: MissionDataSource.MISSION,
                        reason: DataLoadErrorReason.ENTRY_IS_INVALID,
                        dataObjectType: DataObjectType.MISSION_STATE,
                        entryId: MissionEngineTestHarnessIds.missionStateId,
                        issues: [expect.objectContaining({ path: ["mapId"] })],
                    }),
                ],
            })
        })
    })

    describe("when the mission state is null", () => {
        it("reports that the mission state is not an entry", () => {
            const result = new MissionEngine().loadMissionFromJson({
                ...validMissionJsonData(),
                missionState: null,
            })

            expect(result).toEqual({
                isValid: false,
                loadErrors: [
                    {
                        dataSource: MissionDataSource.MISSION,
                        reason: DataLoadErrorReason.SECTION_IS_NOT_AN_ENTRY_OR_LIST,
                        dataObjectType: DataObjectType.MISSION_STATE,
                        receivedJsonType: ReceivedJsonType.NULL,
                    },
                ],
            })
        })
    })
})

describe("MissionEngine.loadMissionFromJson when the mission state is wrapped in a saved file", () => {
    it("loads the wrapped mission state", () => {
        const result = new MissionEngine().loadMissionFromJson({
            ...validMissionJsonData(),
            missionState: {
                createdAt: "2026-12-11T00:00:00.000Z",
                data: MissionEngineTestHarness.serializeMissionState(),
            },
        })

        expect(result).toEqual({ isValid: true, warnings: [] })
    })
})
