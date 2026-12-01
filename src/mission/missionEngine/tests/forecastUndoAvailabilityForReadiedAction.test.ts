import { beforeEach, describe, expect, it } from "vitest"
import { MissionEngine } from "../missionEngine.js"
import type { BattleSquaddieId } from "../../../squaddie/inBattle/battleSquaddieId.js"
import {
    createTwoPlayerMission,
    TwoPlayerMissionActionIds,
} from "../../../testUtils/mission/twoPlayerMission.js"
import { SquaddieTurnActionRecordUndoBlockedReason } from "../../history/squaddieTurnActionRecord.js"
import {
    MissionEngineTestHarness,
    MissionEngineTestHarnessIds,
} from "../../../testUtils/mission/missionEngineTestHarness.js"
import { DEFAULT_END_TURN_ACTION_ID } from "../../../squaddieAction/squaddieAction.js"
import type { ReadiedAction } from "../../readiedAction.js"

const readyActionOrThrow = (
    missionEngine: MissionEngine,
    readiedAction: ReadiedAction
): void => {
    const readyActionResult = missionEngine.readyAction(readiedAction)
    if (!readyActionResult.isValid)
        throw new Error(
            `[readyActionOrThrow]: ${readiedAction.action.id} was rejected: ${JSON.stringify(readyActionResult.rejection)}`
        )
}

describe("MissionEngine.forecastUndoAvailabilityForReadiedAction", () => {
    let missionEngine: MissionEngine
    let player1Id: BattleSquaddieId
    let player2Id: BattleSquaddieId

    beforeEach(() => {
        ;({ missionEngine, player1Id, player2Id } = createTwoPlayerMission())
    })

    const readyPlayer1Action = (
        actionId: string,
        targets: BattleSquaddieId[] = [player1Id]
    ) =>
        readyActionOrThrow(missionEngine, {
            actor: player1Id,
            targets,
            action: { id: actionId },
        })

    const spendPlayer1ActionPointsDownToOne = () => {
        while (
            missionEngine.getSquaddieInfo(player1Id).currentActionPoints > 1
        ) {
            readyPlayer1Action(TwoPlayerMissionActionIds.jab)
            missionEngine.useActionAndGetResults()
        }
    }

    const cannotUndoBecauseNoHumanSquaddieCanAct = {
        canUndo: false,
        reason: SquaddieTurnActionRecordUndoBlockedReason.NO_HUMAN_SQUADDIE_CAN_ACT_AFTERWARD,
    }

    describe("when no mission is loaded", () => {
        it("throws", () => {
            expect(() =>
                new MissionEngine().forecastUndoAvailabilityForReadiedAction()
            ).toThrow("missionManager is undefined")
        })
    })

    describe("when no action is readied", () => {
        it("throws", () => {
            expect(() =>
                missionEngine.forecastUndoAvailabilityForReadiedAction()
            ).toThrow("readiedAction is undefined")
        })
    })

    describe("when another player squaddie can still act", () => {
        it("reports the player can undo an action that leaves the actor with action points", () => {
            readyPlayer1Action(TwoPlayerMissionActionIds.jab)

            expect(
                missionEngine.forecastUndoAvailabilityForReadiedAction()
            ).toEqual({ canUndo: true })
        })

        it("reports the player can undo ending the actor's turn", () => {
            readyPlayer1Action(DEFAULT_END_TURN_ACTION_ID)

            expect(
                missionEngine.forecastUndoAvailabilityForReadiedAction()
            ).toEqual({ canUndo: true })
        })
    })

    describe("when no other player squaddie can act", () => {
        beforeEach(() => {
            missionEngine.endSquaddieTurn(player2Id)
        })

        it("reports the player can undo an action that leaves the actor with action points", () => {
            readyPlayer1Action(TwoPlayerMissionActionIds.jab)

            expect(
                missionEngine.forecastUndoAvailabilityForReadiedAction()
            ).toEqual({ canUndo: true })
        })

        it("reports the player cannot undo ending the actor's turn", () => {
            readyPlayer1Action(DEFAULT_END_TURN_ACTION_ID)

            expect(
                missionEngine.forecastUndoAvailabilityForReadiedAction()
            ).toEqual(cannotUndoBecauseNoHumanSquaddieCanAct)
        })

        describe("and the actor has one action point left", () => {
            beforeEach(() => {
                spendPlayer1ActionPointsDownToOne()
            })

            it("reports the player cannot undo an action that spends it", () => {
                readyPlayer1Action(TwoPlayerMissionActionIds.jab)

                expect(
                    missionEngine.forecastUndoAvailabilityForReadiedAction()
                ).toEqual(cannotUndoBecauseNoHumanSquaddieCanAct)
            })

            it("reports the player can undo an action that spends no action points", () => {
                readyPlayer1Action(TwoPlayerMissionActionIds.wave)

                expect(
                    missionEngine.forecastUndoAvailabilityForReadiedAction()
                ).toEqual({ canUndo: true })
            })

            describe("and the action that spends it is used", () => {
                beforeEach(() => {
                    readyPlayer1Action(TwoPlayerMissionActionIds.jab)
                    missionEngine.useActionAndGetResults()
                })

                it("leaves the player unable to undo it, as forecast", () => {
                    expect(
                        missionEngine.canUndoLastPlayerUndoableAction().canUndo
                    ).toBe(false)
                })
            })
        })
    })

    describe("when the action heals damaged allies", () => {
        beforeEach(() => {
            ;({ missionEngine, player1Id, player2Id } = createTwoPlayerMission({
                startingDamage: 5,
            }))
            readyPlayer1Action(TwoPlayerMissionActionIds.groupMend, [
                player1Id,
                player2Id,
            ])
        })

        it("reports the player can undo", () => {
            expect(
                missionEngine.forecastUndoAvailabilityForReadiedAction()
            ).toEqual({ canUndo: true })
        })

        describe("and the action is used", () => {
            beforeEach(() => {
                missionEngine.useActionAndGetResults()
            })

            it("lets the player undo it, as forecast", () => {
                expect(
                    missionEngine.canUndoLastPlayerUndoableAction()
                ).toMatchObject({ canUndo: true })
            })
        })
    })

    describe("when the action could fail", () => {
        let harness: MissionEngineTestHarness

        beforeEach(() => {
            harness = new MissionEngineTestHarness()
            harness.placeSlitherDemonAdjacentToLini()
            harness.advanceToPlayerTurn()
            readyActionOrThrow(harness, {
                actor: harness.getLiniSquaddieId(),
                targets: [harness.getSlitherDemonSquaddieId()],
                action: {
                    id: MissionEngineTestHarnessIds.lini.scimitarActionId,
                },
            })
        })

        it("reports the player cannot undo, citing the action type", () => {
            expect(harness.forecastUndoAvailabilityForReadiedAction()).toEqual({
                canUndo: false,
                reason: SquaddieTurnActionRecordUndoBlockedReason.ACTION_TYPE_CANNOT_BE_UNDONE,
            })
        })
    })
})
