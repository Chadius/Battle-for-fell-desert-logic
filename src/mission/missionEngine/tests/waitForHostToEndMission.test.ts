import { beforeEach, describe, expect, it } from "vitest"
import {
    MissionEngineTestHarness,
    MissionEngineTestHarnessIds,
} from "../../../testUtils/mission/missionEngineTestHarness.js"
import { SquaddieAffiliation } from "../../../affiliation/affiliation.js"
import type { Movie } from "../../../movie/movie.js"
import { MovieEngineCommand } from "../../../movie/movieEngine.js"
import { MovieSceneType } from "../../../movie/movieScene.js"
import { MovieSceneImageService } from "../../../movie/movieSceneImage.js"
import { RollGenerator } from "../../../squaddieAction/calculate/roll/rollGenerator.js"
import { MissionObjectiveService } from "../../missionObjective.js"
import { MissionObjectiveCriteriaService } from "../../missionObjectiveCriteria.js"
import { MissionObjectiveRewardService } from "../../missionObjectiveReward.js"
import { MissionAffiliationTurn } from "../../missionTurn.js"
import { MissionEngine } from "../missionEngine.js"
import { ReadyActionRejectionReason } from "../readyActionRejection.js"

const KILL_HIT = [6, 6]
const VICTORY_OBJECTIVE_ID = "victory"
const VICTORY_MOVIE_ID = "victory-movie"

const victoryMovie: Movie = {
    id: VICTORY_MOVIE_ID,
    firstSceneId: "victory-scene",
    scenes: [
        {
            type: MovieSceneType.IMAGE,
            data: MovieSceneImageService.new({ id: "victory-scene" }),
        },
    ],
}

const useMovieVictoryObjective = (harness: MissionEngineTestHarness): void => {
    harness.removeMissionEndingObjectives()
    harness.registerMovie(victoryMovie)
    harness.addObjective(
        MissionObjectiveService.new({
            id: VICTORY_OBJECTIVE_ID,
            rewards: [
                MissionObjectiveRewardService.newPlayMovieReward(
                    VICTORY_MOVIE_ID
                ),
                MissionObjectiveRewardService.newMissionEndsReward(),
            ],
            criteria: [
                MissionObjectiveCriteriaService.newAllSquaddiesDefeatedCriteria(
                    { affiliations: [SquaddieAffiliation.ENEMY] }
                ),
            ],
        })
    )
}

const newHarnessWithSlitherDemonNextToLini = (): MissionEngineTestHarness => {
    const harness = new MissionEngineTestHarness(new RollGenerator(KILL_HIT))
    harness.placeSlitherDemonAdjacentToLini()
    harness.advanceToPlayerTurn()
    return harness
}

const attackSlitherDemonWithLastActionPoint = (
    harness: MissionEngineTestHarness
): void => {
    harness.missionManager!.inBattleSquaddieManager!.spendActionPoints({
        battleSquaddieId: harness.getLiniSquaddieId(),
        actionPoints: 2,
    })
    harness.readyAction({
        actor: harness.getLiniSquaddieId(),
        targets: [harness.getSlitherDemonSquaddieId()],
        action: { id: MissionEngineTestHarnessIds.lini.scimitarActionId },
    })
    harness.useActionAndGetResults()
}

const terminalObjectiveIds = (engine: MissionEngine): string[] =>
    engine
        .getCompletedTerminalButNotRewardedObjectives()
        .map((objective) => objective.id)

describe("waiting for the host to end the mission", () => {
    let harness: MissionEngineTestHarness

    describe("when an objective that plays a movie and ends the mission is completed", () => {
        beforeEach(() => {
            harness = newHarnessWithSlitherDemonNextToLini()
            useMovieVictoryObjective(harness)
            attackSlitherDemonWithLastActionPoint(harness)
        })

        it("plays the movie", () => {
            expect(harness.isMoviePlaying()).toBe(true)
        })

        it("is not done while the movie plays", () => {
            expect(harness.isDone()).toBe(false)
        })

        it("lists the objective as waiting for its reward", () => {
            expect(terminalObjectiveIds(harness)).toEqual([
                VICTORY_OBJECTIVE_ID,
            ])
        })

        describe("once the movie ends", () => {
            beforeEach(() => {
                harness.processMovieCommand(MovieEngineCommand.STOP)
            })

            it("is still not done", () => {
                expect(harness.isDone()).toBe(false)
            })

            it("stays in the phase where the mission was won", () => {
                expect(harness.getCurrentAffiliationTurn()).toBe(
                    MissionAffiliationTurn.PLAYER_TURN
                )
            })

            it("does not replay the movie when objectives are checked again", () => {
                harness.checkAndTriggerObjectiveRewards()

                expect(harness.isMoviePlaying()).toBe(false)
            })

            it("is done after the host marks the objective as rewarded", () => {
                harness.markMissionObjectiveAsRewarded(VICTORY_OBJECTIVE_ID)

                expect(harness.isDone()).toBe(true)
            })
        })

        describe("after saving and loading", () => {
            let loadedEngine: MissionEngine

            beforeEach(() => {
                const loadResult = MissionEngine.safeDeserialize(
                    harness.serialize(),
                    harness.missionManager!.inBattleSquaddieManager!
                        .outOfBattleSquaddieManager!
                )
                if (!loadResult.isValid) throw new Error("save did not load")
                loadedEngine = loadResult.missionEngine
            })

            it("remembers the rewards were triggered", () => {
                expect(
                    loadedEngine.getCompletedTerminalButNotRewardedObjectives()[0]
                        .hasTriggeredRewards
                ).toBe(true)
            })

            it("still waits for the host", () => {
                expect(loadedEngine.isDone()).toBe(false)
            })
        })
    })

    describe("when an objective that only ends the mission is completed", () => {
        beforeEach(() => {
            harness = newHarnessWithSlitherDemonNextToLini()
            attackSlitherDemonWithLastActionPoint(harness)
        })

        it("stays in the phase where the mission was won", () => {
            expect(harness.getCurrentAffiliationTurn()).toBe(
                MissionAffiliationTurn.PLAYER_TURN
            )
        })

        it("refuses to ready another action", () => {
            const result = harness.readyAction({
                actor: harness.getLiniSquaddieId(),
                targets: [harness.getLiniSquaddieId()],
                action: { id: MissionEngineTestHarnessIds.lini.healActionId },
            })

            expect(result).toEqual({
                isValid: false,
                rejection: {
                    reason: ReadyActionRejectionReason.MISSION_ENDING,
                },
            })
        })
    })

    describe("when the player team is defeated during the enemy turn", () => {
        beforeEach(() => {
            harness = new MissionEngineTestHarness()
            harness.advanceToPlayerTurn()
            harness.endSquaddieTurn(harness.getLiniSquaddieId())
            harness.missionManager!.inBattleSquaddieManager!.dealDamageToSquaddie(
                {
                    battleSquaddieId: harness.getLiniSquaddieId(),
                    damage: { amount: 999, type: undefined },
                }
            )
            harness.useActionAndGetResults()
        })

        it("does not ready another AI action", () => {
            expect(harness.getReadiedAction()).toBeUndefined()
        })

        it("stays in the enemy turn", () => {
            expect(harness.getCurrentAffiliationTurn()).toBe(
                MissionAffiliationTurn.ENEMY_TURN
            )
        })

        it("stays on the same turn", () => {
            expect(harness.getCurrentTurnNumber()).toBe(0)
        })
    })
})
