import { beforeEach, describe, expect, it } from "vitest"
import { MissionEngine } from "../missionEngine.js"
import {
    MissionEngineTestHarness,
    MissionEngineTestHarnessIds,
} from "../../../testUtils/mission/missionEngineTestHarness.js"
import { MissionStateService } from "../../missionState.js"
import {
    DataLoadErrorReason,
    DataObjectType,
    ReceivedJsonType,
} from "../../../dataLoad/dataLoadError.js"
import type { MissionStateLoadResult } from "../../missionJsonLoad.js"

const serializedMissionState = ({ id, mapId }: { id: string; mapId: string }) =>
    MissionStateService.serialize(MissionStateService.new({ id, mapId }))

const currentMissionStateId = (engine: MissionEngine) =>
    engine.serialize().missionState?.id

describe("MissionEngineTestHarness.serializeCurrentMissionState", () => {
    it("includes completed deployment IDs from the running engine", () => {
        const harness = new MissionEngineTestHarness()

        const serialized = harness.serializeCurrentMissionState()

        expect(serialized.deployments?.completedDeploymentIds).toContain("lini")
        expect(serialized.deployments?.completedDeploymentIds).toContain(
            "slither-demon"
        )
    })

    it("produces a state that passes validation when reloaded into the running engine", () => {
        const harness = new MissionEngineTestHarness()

        const result = harness.reloadMissionStateFromJson(
            harness.serializeCurrentMissionState()
        )

        expect(result).toEqual({ isValid: true })
    })
})

describe("MissionEngine.reloadMissionStateFromJson", () => {
    let harness: MissionEngineTestHarness
    let originalMissionStateId: string | undefined

    beforeEach(() => {
        harness = new MissionEngineTestHarness()
        originalMissionStateId = currentMissionStateId(harness)
    })

    describe("when the mission state is valid", () => {
        let result: MissionStateLoadResult

        beforeEach(() => {
            result = harness.reloadMissionStateFromJson(
                serializedMissionState({
                    id: "new-mission",
                    mapId: MissionEngineTestHarnessIds.mapId,
                })
            )
        })

        it("reports it is valid", () => {
            expect(result).toEqual({ isValid: true })
        })

        it("replaces the mission state", () => {
            expect(currentMissionStateId(harness)).toBe("new-mission")
        })
    })

    describe("when the mission state names a map that was not loaded", () => {
        let result: MissionStateLoadResult

        beforeEach(() => {
            result = harness.reloadMissionStateFromJson(
                serializedMissionState({
                    id: "replacement",
                    mapId: "nonexistent-map",
                })
            )
        })

        it("reports a validation error naming the missing map", () => {
            expect(result).toEqual({
                isValid: false,
                validationErrors: expect.arrayContaining([
                    expect.stringContaining("nonexistent-map"),
                ]),
            })
        })

        it("keeps the existing mission state", () => {
            expect(currentMissionStateId(harness)).toBe(originalMissionStateId)
        })
    })

    describe("when the mission state is not an object", () => {
        let result: MissionStateLoadResult

        beforeEach(() => {
            result = harness.reloadMissionStateFromJson(null)
        })

        it("reports the mission state section as a load error", () => {
            expect(result).toEqual({
                isValid: false,
                loadErrors: [
                    {
                        reason: DataLoadErrorReason.SECTION_IS_NOT_AN_ENTRY_OR_LIST,
                        dataObjectType: DataObjectType.MISSION_STATE,
                        receivedJsonType: ReceivedJsonType.NULL,
                    },
                ],
            })
        })

        it("keeps the existing mission state", () => {
            expect(currentMissionStateId(harness)).toBe(originalMissionStateId)
        })
    })

    describe("when the mission state fails its schema", () => {
        it("reports the invalid mission state entry with the field issues", () => {
            const result = harness.reloadMissionStateFromJson({
                id: "broken-mission",
            })

            expect(result).toEqual({
                isValid: false,
                loadErrors: [
                    expect.objectContaining({
                        reason: DataLoadErrorReason.ENTRY_IS_INVALID,
                        dataObjectType: DataObjectType.MISSION_STATE,
                        entryId: "broken-mission",
                        issues: expect.arrayContaining([
                            expect.objectContaining({ path: ["mapId"] }),
                        ]),
                    }),
                ],
            })
        })
    })

    describe("when no mission has been loaded", () => {
        it("throws, naming the missing mission manager", () => {
            const engine = new MissionEngine()
            expect(() =>
                engine.reloadMissionStateFromJson(
                    serializedMissionState({ id: "m", mapId: "any" })
                )
            ).toThrow("missionManager is undefined")
        })
    })
})
