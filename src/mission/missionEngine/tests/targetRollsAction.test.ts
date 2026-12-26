import { describe, expect, it } from "vitest"
import { RollGenerator } from "../../../squaddieAction/calculate/roll/rollGenerator.js"
import {
    MissionEngineTestHarness,
    MissionEngineTestHarnessIds,
} from "../../../testUtils/mission/missionEngineTestHarness.js"
import { SquaddieIdConverterService } from "../../../squaddie/idConverterService.js"
import { DegreeOfSuccess } from "../../../degreesOfSuccess/degreeOfSuccess.js"
import type { SerializedResolvedAction } from "../../resolvedAction.js"

function advanceHarnessToPlayerTurn(harness: MissionEngineTestHarness): void {
    harness.transitionToNextPhase()
    harness.transitionToNextPhase()
}

function useSolarSphereAndGetResult(rollQueue: number[]): {
    resolvedAction: SerializedResolvedAction
    demonKey: string
} {
    const harness = new MissionEngineTestHarness(new RollGenerator(rollQueue))
    advanceHarnessToPlayerTurn(harness)

    const liniId = harness.getLiniSquaddieId()
    const demonId = harness.getSlitherDemonSquaddieId()
    const demonKey = SquaddieIdConverterService.squaddieIdToKey(demonId)

    const coordinateMapManager =
        harness.missionManager!.coordinateMapCollectionManager!
    coordinateMapManager.removeSquaddie({
        mapId: MissionEngineTestHarnessIds.mapId,
        battleSquaddieId: demonId,
    })
    coordinateMapManager.addSquaddie({
        mapId: MissionEngineTestHarnessIds.mapId,
        battleSquaddieId: demonId,
        coordinate: { row: 0, col: 2 },
    })

    harness.readyAction({
        actor: liniId,
        targets: [demonId],
        action: { id: MissionEngineTestHarnessIds.lini.solarSphereActionId },
    })

    return { resolvedAction: harness.useActionAndGetResults(), demonKey }
}

describe("Solar Sphere — TARGETS_ROLL_TO_RESIST", () => {
    describe("actorRoll is undefined because targets roll independently", () => {
        it("actorRoll is undefined on the returned ResolvedAction", () => {
            const { resolvedAction } = useSolarSphereAndGetResult([5, 4])

            expect(resolvedAction.actorRoll).toBeUndefined()
        })
    })

    describe("each target carries the roll it made", () => {
        it("targetRoll on the target result matches the supplied roll", () => {
            const { resolvedAction, demonKey } = useSolarSphereAndGetResult([
                5, 4,
            ])

            expect(resolvedAction.targetResults[demonKey].targetRoll).toEqual([
                5, 4,
            ])
        })
    })

    describe("degree of success matches the target roll result", () => {
        it("SUCCESS when the target roll is high enough (5, 4 → degreeValue 0)", () => {
            const { resolvedAction, demonKey } = useSolarSphereAndGetResult([
                5, 4,
            ])

            expect(resolvedAction.targetResults[demonKey].degreeOfSuccess).toBe(
                DegreeOfSuccess.SUCCESS
            )
        })

        it("FAILURE when the target roll is too low (3, 3 → degreeValue -3)", () => {
            const { resolvedAction, demonKey } = useSolarSphereAndGetResult([
                3, 3,
            ])

            expect(resolvedAction.targetResults[demonKey].degreeOfSuccess).toBe(
                DegreeOfSuccess.FAILURE
            )
        })
    })
})
