import { describe, expect, it } from "vitest"
import {
    MissionEngineTestHarness,
    MissionEngineTestHarnessIds,
} from "../../../testUtils/mission/missionEngineTestHarness.js"
import { MissionEngine } from "../missionEngine.js"

const loadFromSave = (missionEngine: MissionEngine): MissionEngine => {
    const loadResult = MissionEngine.safeDeserialize(
        JSON.parse(JSON.stringify(missionEngine.serialize())),
        missionEngine.missionManager!.inBattleSquaddieManager!
            .outOfBattleSquaddieManager!
    )
    if (!loadResult.isValid) throw new Error("[loadFromSave]: save is invalid")
    return loadResult.missionEngine
}

describe("when a mission is saved after an action and loaded again", () => {
    it("still reports the resolved action", () => {
        const harness = new MissionEngineTestHarness()
        harness.placeSlitherDemonAdjacentToLini()
        harness.advanceToPlayerTurn()
        harness.readyAction({
            actor: harness.getLiniSquaddieId(),
            targets: [harness.getSlitherDemonSquaddieId()],
            action: { id: MissionEngineTestHarnessIds.lini.scimitarActionId },
        })
        const resolvedAction = harness.useActionAndGetResults()

        const loadedMissionEngine = loadFromSave(harness)

        expect(loadedMissionEngine.getSerializedResolvedAction()).toEqual(
            resolvedAction
        )
    })
})
