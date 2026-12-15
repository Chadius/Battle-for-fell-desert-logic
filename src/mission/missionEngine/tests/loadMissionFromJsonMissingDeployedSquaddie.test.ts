import { describe, expect, it } from "vitest"
import { MissionEngine } from "../missionEngine.js"
import {
    MissionEngineTestHarness,
    MissionEngineTestHarnessIds,
} from "../../../testUtils/mission/missionEngineTestHarness.js"
import type { MissionJsonData } from "../../missionJsonLoad.js"
import type { SerializedMissionState } from "../../missionState.js"

const missingAttributeSheetId = "missing-attribute-sheet"
const missingSquaddieId = "missing-squaddie"
const liniDeploymentId = "lini"
const liniOutOfBattleSquaddieId =
    MissionEngineTestHarnessIds.lini.outOfBattleSquaddieId

const validMissionJsonData = (): MissionJsonData => ({
    squaddies: MissionEngineTestHarness.serializeSquaddies(),
    attributeSheets: MissionEngineTestHarness.serializeAttributeSheets(),
    maps: MissionEngineTestHarness.serializeMaps(),
    actions: MissionEngineTestHarness.serializeActions(),
    missionState: MissionEngineTestHarness.serializeMissionState(),
})

const squaddiesWithLiniMissingAttributeSheet = () =>
    MissionEngineTestHarness.serializeSquaddies().map((squaddie) =>
        squaddie.id === liniOutOfBattleSquaddieId
            ? { ...squaddie, attributeSheetId: missingAttributeSheetId }
            : squaddie
    )

const missionStateDeployingMissingSquaddieInsteadOfLini =
    (): SerializedMissionState => {
        const missionState = MissionEngineTestHarness.serializeMissionState()
        return {
            ...missionState,
            deployments: {
                ...missionState.deployments!,
                required: missionState.deployments!.required.map(
                    (deployment) =>
                        deployment.id === liniDeploymentId
                            ? {
                                  ...deployment,
                                  outOfBattleSquaddieId: missingSquaddieId,
                              }
                            : deployment
                ),
            },
        }
    }

describe("MissionEngine.loadMissionFromJson when a deployed squaddie cannot be built", () => {
    describe("when a deployed squaddie's attribute sheet is missing", () => {
        it("returns a validation error naming the attribute sheet and its squaddie", () => {
            const result = new MissionEngine().loadMissionFromJson({
                ...validMissionJsonData(),
                squaddies: squaddiesWithLiniMissingAttributeSheet(),
            })

            expect(result).toEqual({
                isValid: false,
                validationErrors: [
                    expect.stringContaining(
                        `attributeSheet "${missingAttributeSheetId}" for outOfBattleSquaddie "${liniOutOfBattleSquaddieId}" not found`
                    ),
                ],
                warnings: [],
            })
        })
    })

    describe("when a deployment names a squaddie that was not loaded", () => {
        it("returns a validation error naming the squaddie", () => {
            const result = new MissionEngine().loadMissionFromJson({
                ...validMissionJsonData(),
                missionState:
                    missionStateDeployingMissingSquaddieInsteadOfLini(),
            })

            expect(result).toEqual({
                isValid: false,
                validationErrors: [
                    expect.stringContaining(
                        `outOfBattleSquaddie "${missingSquaddieId}" not found`
                    ),
                ],
                warnings: [],
            })
        })
    })

    describe("when a mission state is reloaded after a load rejected for a missing squaddie", () => {
        it("does not start from the rejected load's files", () => {
            const engine = new MissionEngine()
            engine.loadMissionFromJson({
                ...validMissionJsonData(),
                missionState:
                    missionStateDeployingMissingSquaddieInsteadOfLini(),
            })

            const result = engine.reloadMissionStateFromJson(
                MissionEngineTestHarness.serializeMissionState()
            )

            expect(result).toEqual({
                isValid: false,
                validationErrors: expect.any(Array),
            })
        })
    })
})
