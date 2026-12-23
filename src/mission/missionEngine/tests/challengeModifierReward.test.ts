import { beforeEach, describe, expect, it } from "vitest"
import { MissionEngineTestHarness } from "../../../testUtils/mission/missionEngineTestHarness.js"
import { MissionObjectiveService } from "../../missionObjective.js"
import { MissionObjectiveRewardService } from "../../missionObjectiveReward.js"
import { MissionObjectiveCriteriaService } from "../../missionObjectiveCriteria.js"
import { SquaddieAffiliation } from "../../../affiliation/affiliation.js"
import { ChallengeModifierType } from "../../../squaddieAction/calculate/challengeModifier/challengeModifierSetting.js"
import { MovieSceneImageService } from "../../../movie/movieSceneImage.js"
import { MovieSceneType } from "../../../movie/movieScene.js"
import type { Movie } from "../../../movie/movie.js"

const makeMovie = (id: string, sceneId: string): Movie => ({
    id,
    firstSceneId: sceneId,
    scenes: [
        {
            type: MovieSceneType.IMAGE,
            data: MovieSceneImageService.new({
                id: sceneId,
            }),
        },
    ],
})

describe("SET_CHALLENGE_MODIFIER reward", () => {
    describe("when an action completes an objective with a SET_CHALLENGE_MODIFIER reward", () => {
        let harness: MissionEngineTestHarness

        beforeEach(() => {
            harness = new MissionEngineTestHarness()
            harness.removeMissionEndingObjectives()
            harness.addObjective(
                MissionObjectiveService.new({
                    id: "turn-on-training-wheels",
                    rewards: [
                        MissionObjectiveRewardService.newSetChallengeModifierReward(
                            ChallengeModifierType.TRAINING_WHEELS,
                            true
                        ),
                    ],
                    criteria: [
                        MissionObjectiveCriteriaService.newAllSquaddiesDefeatedCriteria(
                            {
                                affiliations: [SquaddieAffiliation.ENEMY],
                            }
                        ),
                    ],
                })
            )
            harness.defeatSlitherDemon()
            harness.advanceToPlayerTurn()
            harness.endSquaddieTurn(harness.getLiniSquaddieId())
        })

        it("applies the challenge modifier value", () => {
            expect(
                harness.getChallengeModifierSetting()?.[
                    ChallengeModifierType.TRAINING_WHEELS
                ]
            ).toBe(true)
        })

        it("marks the objective as rewarded so it is not applied again", () => {
            const objectivesStillNeedingReward =
                harness.getCompletedButNotRewardedMissionObjectives()

            expect(
                objectivesStillNeedingReward.some(
                    (objective) => objective.id === "turn-on-training-wheels"
                )
            ).toBe(false)
        })
    })

    describe("when an objective bundles a SET_CHALLENGE_MODIFIER reward with a PLAY_MOVIE reward", () => {
        let harness: MissionEngineTestHarness

        beforeEach(() => {
            harness = new MissionEngineTestHarness()
            harness.removeMissionEndingObjectives()
            harness.registerMovie(makeMovie("victory-movie", "victory-scene"))
            harness.addObjective(
                MissionObjectiveService.new({
                    id: "bundled-rewards",
                    rewards: [
                        MissionObjectiveRewardService.newPlayMovieReward(
                            "victory-movie"
                        ),
                        MissionObjectiveRewardService.newSetChallengeModifierReward(
                            ChallengeModifierType.TRAINING_WHEELS,
                            true
                        ),
                    ],
                    criteria: [
                        MissionObjectiveCriteriaService.newAllSquaddiesDefeatedCriteria(
                            {
                                affiliations: [SquaddieAffiliation.ENEMY],
                            }
                        ),
                    ],
                })
            )
            harness.advanceToPlayerTurn()
            harness.defeatSlitherDemon()
        })

        it("still applies the challenge modifier reward", () => {
            harness.endSquaddieTurn(harness.getLiniSquaddieId())

            expect(
                harness.getChallengeModifierSetting()?.[
                    ChallengeModifierType.TRAINING_WHEELS
                ]
            ).toBe(true)
        })
    })

    describe("when an objective's PLAY_MOVIE reward references a movie that was never registered", () => {
        it("is left unrewarded for the caller to resolve", () => {
            const harness = new MissionEngineTestHarness()
            harness.removeMissionEndingObjectives()
            harness.addObjective(
                MissionObjectiveService.new({
                    id: "unregistered-movie",
                    rewards: [
                        MissionObjectiveRewardService.newPlayMovieReward(
                            "movie-that-was-never-registered"
                        ),
                    ],
                    criteria: [
                        MissionObjectiveCriteriaService.newAllSquaddiesDefeatedCriteria(
                            {
                                affiliations: [SquaddieAffiliation.ENEMY],
                            }
                        ),
                    ],
                })
            )
            harness.defeatSlitherDemon()
            harness.advanceToPlayerTurn()

            harness.endSquaddieTurn(harness.getLiniSquaddieId())

            const objectivesStillNeedingReward =
                harness.getCompletedButNotRewardedMissionObjectives()
            expect(
                objectivesStillNeedingReward.some(
                    (objective) => objective.id === "unregistered-movie"
                )
            ).toBe(true)
        })
    })
})
