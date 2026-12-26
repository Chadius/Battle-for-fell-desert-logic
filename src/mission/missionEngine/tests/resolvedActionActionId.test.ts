import { beforeEach, describe, expect, it } from "vitest"
import {
    MissionEngineTestHarness,
    MissionEngineTestHarnessIds,
} from "../../../testUtils/mission/missionEngineTestHarness.js"
import { SquaddieActionService } from "../../../squaddieAction/squaddieAction.js"
import type { SerializedResolvedAction } from "../../resolvedAction.js"

describe("MissionEngine — ResolvedAction names the action it came from", () => {
    describe("when a squaddie uses a readied action", () => {
        let resolvedAction: SerializedResolvedAction

        beforeEach(() => {
            const harness = new MissionEngineTestHarness()
            harness.placeSlitherDemonAdjacentToLini()
            harness.advanceToPlayerTurn()
            harness.readyAction({
                actor: harness.getLiniSquaddieId(),
                targets: [harness.getSlitherDemonSquaddieId()],
                action: {
                    id: MissionEngineTestHarnessIds.lini.scimitarActionId,
                },
            })
            resolvedAction = harness.useActionAndGetResults()
        })

        it("records the readied action's id", () => {
            expect(resolvedAction.actionId).toBe(
                MissionEngineTestHarnessIds.lini.scimitarActionId
            )
        })
    })

    describe("when a squaddie ends their turn", () => {
        let resolvedAction: SerializedResolvedAction

        beforeEach(() => {
            const harness = new MissionEngineTestHarness()
            harness.advanceToPlayerTurn()
            resolvedAction = harness.endSquaddieTurn(
                harness.getLiniSquaddieId()
            )
        })

        it("records the end-turn action's id", () => {
            expect(resolvedAction.actionId).toBe(
                SquaddieActionService.defaultEndTurn().id
            )
        })
    })
})
