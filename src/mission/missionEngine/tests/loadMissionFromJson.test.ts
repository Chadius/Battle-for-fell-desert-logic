import { beforeEach, describe, expect, it } from "vitest"
import { MissionEngine } from "../missionEngine.js"
import {
    MissionEngineTestHarness,
    MissionEngineTestHarnessIds,
} from "../../../testUtils/mission/missionEngineTestHarness.js"
import { MissionStateService } from "../../missionState.js"

const loadValidMission = (engine: MissionEngine) =>
    engine.loadMissionFromJson({
        squaddies: MissionEngineTestHarness.serializeSquaddies(),
        attributeSheets: MissionEngineTestHarness.serializeAttributeSheets(),
        maps: MissionEngineTestHarness.serializeMaps(),
        actions: MissionEngineTestHarness.serializeActions(),
        missionState: MissionEngineTestHarness.serializeMissionState(),
    })

describe("MissionEngine.loadMissionFromJson", () => {
    it("accepts a complete resource set", () => {
        const engine = new MissionEngine()
        const result = loadValidMission(engine)
        expect(result).toEqual({ isValid: true, warnings: [] })
    })

    it("reports validation errors when the mission state references a nonexistent map", () => {
        const engine = new MissionEngine()
        const badState = MissionStateService.new({
            id: "bad-mission",
            mapId: "nonexistent-map",
        })

        const result = engine.loadMissionFromJson({
            maps: MissionEngineTestHarness.serializeMaps(),
            actions: MissionEngineTestHarness.serializeActions(),
            missionState: MissionStateService.serialize(badState),
        })

        expect(result).toEqual({
            isValid: false,
            validationErrors: expect.arrayContaining([
                expect.stringContaining("nonexistent-map"),
            ]),
            warnings: [],
        })
    })

    it("succeeds without optional items field", () => {
        const engine = new MissionEngine()
        const result = loadValidMission(engine)
        expect(result.isValid).toBeTruthy()
    })

    it("auto-creates a MissionManager when none exists", () => {
        const engine = new MissionEngine()
        expect(engine.missionManager).toBeUndefined()
        loadValidMission(engine)
        expect(engine.missionManager).toBeDefined()
    })

    it("does not place squaddies on the map before finalizeLoadingMission", () => {
        const engine = new MissionEngine()
        loadValidMission(engine)

        const liniInBattleId =
            engine.missionManager?.inBattleSquaddieManager?.getBattleSquaddieIdsByOutOfBattleSquaddieId(
                MissionEngineTestHarnessIds.lini.outOfBattleSquaddieId
            )[0]
        expect(liniInBattleId).toBeDefined()
        const position = engine.getSquaddiePosition(liniInBattleId!)
        expect(position).toBeUndefined()
    })
})

describe("MissionEngine.finalizeLoadingMission", () => {
    const missionFileErrorResult = {
        isValid: false,
        missionFileErrors: expect.arrayContaining([expect.any(String)]),
    }

    describe("after a valid load", () => {
        let engine: MissionEngine

        beforeEach(() => {
            engine = new MissionEngine()
            loadValidMission(engine)
        })

        it("accepts the mission", () => {
            const result = engine.finalizeLoadingMission()
            expect(result.isValid).toBe(true)
        })

        it("places Lini on the map at the deployment coordinate", () => {
            engine.finalizeLoadingMission()
            const liniInBattleId =
                engine.missionManager?.inBattleSquaddieManager?.getBattleSquaddieIdsByOutOfBattleSquaddieId(
                    MissionEngineTestHarnessIds.lini.outOfBattleSquaddieId
                )[0]
            expect(liniInBattleId).toBeDefined()
            const position = engine.getSquaddiePosition(liniInBattleId!)
            expect(position).toBeDefined()
        })

        it("places Slither Demon on the map at the deployment coordinate", () => {
            engine.finalizeLoadingMission()
            const demonInBattleId =
                engine.missionManager?.inBattleSquaddieManager?.getBattleSquaddieIdsByOutOfBattleSquaddieId(
                    MissionEngineTestHarnessIds.slitherDemon
                        .outOfBattleSquaddieId
                )[0]
            expect(demonInBattleId).toBeDefined()
            const position = engine.getSquaddiePosition(demonInBattleId!)
            expect(position).toBeDefined()
        })
    })

    it("reports mission file errors when called without a prior valid load", () => {
        const engine = new MissionEngine()
        const result = engine.finalizeLoadingMission()
        expect(result).toEqual(missionFileErrorResult)
    })

    describe("after an invalid load", () => {
        let engine: MissionEngine

        beforeEach(() => {
            engine = new MissionEngine()
            engine.loadMissionFromJson({
                maps: MissionEngineTestHarness.serializeMaps(),
                missionState: MissionStateService.serialize(
                    MissionStateService.new({
                        id: "bad",
                        mapId: "nonexistent-map",
                    })
                ),
            })
        })

        it("reports mission file errors, not a rejection", () => {
            const result = engine.finalizeLoadingMission()
            expect(result).toEqual(missionFileErrorResult)
        })
    })
})
