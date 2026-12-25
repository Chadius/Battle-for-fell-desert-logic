import { MissionManager } from "../missionManager.js"
import type {
    MissionJsonData,
    MissionLoadResult,
    MissionStateLoadResult,
} from "../missionJsonLoad.js"
import type { ArmyMissionResult } from "../../campaign/army/army.js"
import type { CampaignSquaddie } from "../../campaign/army/campaignSquaddie.js"
import {
    type ActionableCoordinate,
    type MovementDestinationWithCost,
    type ReachableActionTarget,
    type ReachablePreviewQueryOptions,
} from "../../squaddieAction/calculate/reachablePreview/reachablePreviewCalculator.js"
import type { Movie } from "../../movie/movie.js"
import {
    MovieDecisionRejectionReason,
    type MovieDecisionResult,
} from "../../movie/movieDecisionRejection.js"
import {
    MovieEngine,
    MovieEngineState,
    type TMovieEngineCommand,
} from "../../movie/movieEngine.js"
import {
    type MissionObjectiveReward,
    MissionObjectiveRewardType,
} from "../missionObjectiveReward.js"
import {
    type FinalizeLoadingMissionRejection,
    FinalizeLoadingMissionRejectionReason,
    type FinalizeLoadingMissionResult,
} from "./finalizeLoadingMissionRejection.js"
import {
    type CampaignSquaddieDeploymentRejection,
    CampaignSquaddieDeploymentRejectionReason,
    type CampaignSquaddieDeploymentResult,
} from "./campaignSquaddieDeploymentRejection.js"
import {
    type LastActionUndoAvailability,
    type SquaddieTurnActionRecord,
    SquaddieTurnActionRecordService,
    SquaddieTurnActionRecordUndoBlockedReason,
    type TSquaddieTurnActionRecordUndoBlockedReason,
    type UndoAvailability,
    type UndoResult,
} from "../history/squaddieTurnActionRecord.js"
import {
    type InMissionSummary,
    InMissionSummaryService,
    type SerializedInMissionSummary,
} from "../inMissionSummary.js"
import {
    type SerializedForecastedActionResult,
    SquaddieActionResultCalculator,
} from "../../squaddieAction/calculate/result/squaddieActionResultCalculator.js"
import { RollGenerator } from "../../squaddieAction/calculate/roll/rollGenerator.js"
import type { TDegreeOfSuccess } from "../../degreesOfSuccess/degreeOfSuccess.js"
import {
    type SerializedSquaddieActionResult,
    type SquaddieActionResult,
    SquaddieActionResultService,
} from "../../squaddieAction/calculate/result/squaddieActionResult.js"
import type { MissionObjective } from "../missionObjective.js"
import { MissionObjectiveService } from "../missionObjective.js"
import type { MissionObjectiveCriteriaContext } from "../missionObjectiveCriteria.js"
import {
    MissionObjectiveProgressService,
    type MissionObjectiveStatus,
} from "../missionObjectiveProgress.js"
import {
    type BattleSquaddieId,
    BattleSquaddieIdService,
} from "../../squaddie/inBattle/battleSquaddieId.js"
import type { SquaddieInfo } from "../../squaddie/inBattle/squaddieInfo.js"
import {
    MissionTurnService,
    type TMissionAffiliationTurn,
} from "../missionTurn.js"
import {
    DEFAULT_END_TURN_ACTION_ID,
    type SerializedSquaddieAction,
    type SquaddieAction,
    SquaddieActionService,
} from "../../squaddieAction/squaddieAction.js"
import {
    type ActionResult,
    ActionResultService,
    type SerializedActionResult,
} from "../actionResult.js"
import type { TargetResult } from "../targetResult.js"
import {
    type ReadiedAction,
    ReadiedActionService,
    type SerializedReadiedAction,
} from "../readiedAction.js"
import {
    SquaddieAffiliation,
    type TSquaddieAffiliation,
} from "../../affiliation/affiliation.js"
import { SquaddieIdConverterService } from "../../squaddie/idConverterService.js"
import {
    type AimCoordinateResult,
    calculateAimCoordinateResults,
    SquaddieActionValidationService,
    type SquaddieActionValidity,
} from "../../squaddieAction/calculate/validity/squaddieActionValidationService.js"
import type {
    OffsetMaybeOffmapCoordinate,
    SerializedCoordinateMap,
    SquaddiePosition,
} from "../../coordinateMap/coordinateMap.js"
import type { OffsetCoordinate } from "../../coordinateMap/offsetCoordinate.js"
import { TurnControllerService, TurnControllerType } from "../turnController.js"
import { StrategyControllerService } from "../strategyController.js"
import { SimpleAggressorStrategy } from "../strategies/simpleAggressorStrategy.js"
import type { AiStrategy } from "../aiStrategy.js"
import { type DebugFlags, DebugFlagsService } from "../debugFlags.js"
import {
    type ChallengeModifierSetting,
    ChallengeModifierSettingService,
    type TChallengeModifierType,
} from "../../squaddieAction/calculate/challengeModifier/challengeModifierSetting.js"
import type { DataLoadError } from "../../dataLoad/dataLoadError.js"
import {
    type SavedMissionEngineParts,
    SavedMissionEngineService,
} from "./savedMissionEngine.js"
import {
    MissionStateService,
    type SerializedMissionState,
} from "../missionState.js"
import { InBattleSquaddieManager } from "../../squaddie/inBattle/inBattleSquaddieManager.js"
import type { SerializedInBattleSquaddieCollection } from "../../squaddie/inBattle/inBattleSquaddieCollection.js"
import type { OutOfBattleSquaddieManager } from "../../squaddie/outOfBattle/outOfBattleSquaddieManager.js"
import { MovieManager } from "../../movie/movieManager.js"
import {
    ReadyActionRejectionReason,
    type ReadyActionResult,
} from "./readyActionRejection.js"
import {
    type MissionStatistics,
    MissionStatisticsService,
} from "../missionStatistics.js"
import {
    MissionTextSubstitutionToken,
    type TMissionTextSubstitutionToken,
} from "./textSubstitutionTokens.js"

export type { TMovieEngineCommand }

export interface MapTileInfo {
    row: number
    col: number
    movementCost: number | undefined
    canStop: boolean
    battleSquaddieId: BattleSquaddieId | undefined
}

export interface MapOverview {
    width: number
    height: number
    tiles: MapTileInfo[][]
}

const MAX_PHASE_TRANSITIONS = 20

const defaultAiStrategy = new SimpleAggressorStrategy()

const defaultStrategyByAffiliation: Partial<
    Record<TSquaddieAffiliation, AiStrategy>
> = {
    [SquaddieAffiliation.ENEMY]: defaultAiStrategy,
    [SquaddieAffiliation.ALLY]: defaultAiStrategy,
    [SquaddieAffiliation.NONE]: defaultAiStrategy,
}
export const MissionMovieEvent = {
    MOVIE_STARTED: "MOVIE_STARTED",
    MOVIE_COMPLETE: "MOVIE_COMPLETE",
} as const satisfies Record<string, string>

export type TMissionMovieEvent =
    (typeof MissionMovieEvent)[keyof typeof MissionMovieEvent]

export interface SerializedMissionEngine {
    missionState?: SerializedMissionState
    inBattleSquaddieCollection?: SerializedInBattleSquaddieCollection
    coordinateMaps?: SerializedCoordinateMap[]
    squaddieActions?: SerializedSquaddieAction[]
    readiedAction?: SerializedReadiedAction
    rollGeneratorQueue: number[]
    actionResults?: SerializedActionResult
    recentPhaseTransitions: TMissionAffiliationTurn[]
    recentTransitionResults: SerializedSquaddieActionResult[]
}

export type MissionEngineSafeDeserializeResult =
    | { isValid: true; missionEngine: MissionEngine }
    | { isValid: false; loadErrors: DataLoadError[] }

export class MissionEngine {
    missionManager?: MissionManager
    readiedAction?: ReadiedAction
    rollGenerator: RollGenerator
    private actionResults?: ActionResult
    private recentPhaseTransitions: TMissionAffiliationTurn[] = []
    private recentTransitionResults: SerializedSquaddieActionResult[] = []
    private activeMovieEngine?: MovieEngine
    private recentMovieEvents: TMissionMovieEvent[] = []
    private readonly queuedMovies: Movie[] = []

    constructor(
        missionManager?: MissionManager,
        rollGenerator?: RollGenerator
    ) {
        this.missionManager = missionManager
        this.rollGenerator = rollGenerator ?? new RollGenerator()
    }

    readyAction({ actor, targets, action }: ReadiedAction): ReadyActionResult {
        if (this.isMoviePlaying()) {
            return {
                isValid: false,
                rejection: { reason: ReadyActionRejectionReason.MOVIE_PLAYING },
            }
        }

        if (this.isWaitingForHostToEndMission()) {
            return {
                isValid: false,
                rejection: {
                    reason: ReadyActionRejectionReason.MISSION_ENDING,
                },
            }
        }

        if (this.isCampaignSquaddieDeploymentInProgress()) {
            return {
                isValid: false,
                rejection: {
                    reason: ReadyActionRejectionReason.CAMPAIGN_SQUADDIE_DEPLOYMENT_IN_PROGRESS,
                },
            }
        }

        let validityCheck = this.canReadyActionBecauseOfAffiliationTurn({
            actor,
            targets,
            action,
        })
        if (!validityCheck.isValid) {
            return validityCheck
        }

        const actionValidation = this.validateReadiedAction({
            actor,
            targets,
            action,
        })
        if (!actionValidation.isValid) {
            return actionValidation
        }

        this.readiedAction = ReadiedActionService.new({
            actor,
            targets,
            action,
        })
        return { isValid: true }
    }

    getReadiedAction(): ReadiedAction | undefined {
        return this.readiedAction
    }

    getSerializedReadiedAction(): SerializedReadiedAction | undefined {
        if (!this.readiedAction) {
            return undefined
        }
        return ReadiedActionService.serialize(this.readiedAction)
    }

    cancelReadiedAction(): void {
        this.readiedAction = undefined
    }

    isDone(): boolean {
        this.throwIfMissionManagerIsUndefined(this.isDone.name)
        return this.missionManager!.hasMissionEnded()
    }

    getInMissionSummary(): InMissionSummary {
        this.throwIfMissionManagerIsUndefined(this.getInMissionSummary.name)
        const summary = this.missionManager!.createInMissionSummary()
        return {
            ...summary,
            recentPhaseTransitions: [...this.recentPhaseTransitions],
        }
    }

    getSerializedInMissionSummary(): SerializedInMissionSummary {
        this.throwIfMissionManagerIsUndefined(
            this.getSerializedInMissionSummary.name
        )
        const inMissionSummary = this.missionManager!.createInMissionSummary()
        return InMissionSummaryService.serialize(inMissionSummary)
    }

    loadSerializedInMissionSummary(
        serializable: SerializedInMissionSummary
    ): void {
        this.throwIfMissionManagerIsUndefined(
            this.loadSerializedInMissionSummary.name
        )
        const inMissionSummary =
            InMissionSummaryService.deserialize(serializable)
        this.missionManager!.loadInMissionSummary(inMissionSummary)
    }

    useActionAndGetResults(): SerializedActionResult {
        this.throwIfMissionManagerIsUndefined(this.useActionAndGetResults.name)
        this.throwIfReadiedActionIsUndefined(this.useActionAndGetResults.name)

        const actorSquaddieKey = SquaddieIdConverterService.squaddieIdToKey(
            this.readiedAction!.actor
        )

        const managerResults = this.missionManager!.useActionAndGetResults({
            ...this.readiedAction!,
            rollGenerator: this.rollGenerator,
        })

        const targetResults: { [squaddieKey: string]: TargetResult } = {}
        this.serializeTargetResults(managerResults, targetResults)

        this.actionResults = {
            actionId: this.readiedAction!.action.id,
            actorRoll: managerResults.actorRoll,
            actorSquaddieKey: actorSquaddieKey,
            targetResults,
        }

        this.readiedAction = undefined

        this.checkAndTriggerObjectiveRewards()
        this.autoAdvanceThroughBookendAffiliationTurns()

        if (this.actionResults == undefined) {
            throw new Error(
                "[MissionEngine.useActionAndGetResults]: this.actionResults is not defined"
            )
        }
        return ActionResultService.serialize(this.actionResults)
    }

    private serializeTargetResults(
        managerResults: {
            actorRoll?: [number, number]
            targetResults: Map<
                string,
                {
                    degreeOfSuccess: TDegreeOfSuccess
                    squaddieActionResults: SquaddieActionResult[]
                    targetRoll?: [number, number]
                }
            >
        },
        targetResults: { [p: string]: TargetResult }
    ) {
        managerResults.targetResults.forEach((value, key) => {
            targetResults[key] = value
        })
    }

    getActionResults(): ActionResult | undefined {
        return this.actionResults
    }

    getSerializedActionResults(): SerializedActionResult | undefined {
        if (this.actionResults == undefined) {
            return undefined
        }
        return ActionResultService.serialize(this.actionResults)
    }

    private missionObjectiveCriteriaContext(): MissionObjectiveCriteriaContext {
        return {
            actionResult: this.actionResults,
            missionTurn: this.missionManager?.missionState?.turn,
            army: this.missionManager?.armyManager?.army,
        }
    }

    getInProgressMissionObjectives(): MissionObjective[] {
        this.throwIfMissionManagerIsUndefined(
            this.getInProgressMissionObjectives.name
        )

        const objectives = this.missionManager!.missionState?.objectives ?? []
        return objectives.filter((objective) => {
            const isComplete = MissionObjectiveService.isComplete(
                objective,
                this.missionManager!.inBattleSquaddieManager!,
                this.missionObjectiveCriteriaContext()
            )
            return !isComplete && !objective.hasGivenReward
        })
    }

    getCompletedButNotRewardedMissionObjectives(): MissionObjective[] {
        this.throwIfMissionManagerIsUndefined(
            this.getCompletedButNotRewardedMissionObjectives.name
        )

        return this.missionManager!.calculateCompletedButNotRewardedMissionObjectives(
            this.missionObjectiveCriteriaContext()
        )
    }

    getCompletedTerminalButNotRewardedObjectives(): MissionObjective[] {
        this.throwIfMissionManagerIsUndefined(
            this.getCompletedTerminalButNotRewardedObjectives.name
        )

        return this.missionManager!.calculateCompletedButNotRewardedMissionObjectives(
            this.missionObjectiveCriteriaContext()
        ).filter(MissionObjectiveService.endsMission)
    }

    getCompletedNonTerminalButNotRewardedObjectives(): MissionObjective[] {
        this.throwIfMissionManagerIsUndefined(
            this.getCompletedNonTerminalButNotRewardedObjectives.name
        )

        return this.missionManager!.calculateCompletedButNotRewardedMissionObjectives(
            this.missionObjectiveCriteriaContext()
        ).filter((objective) => !MissionObjectiveService.endsMission(objective))
    }

    getCompletedAndRewardedMissionObjectives(): MissionObjective[] {
        this.throwIfMissionManagerIsUndefined(
            this.getCompletedAndRewardedMissionObjectives.name
        )

        const objectives = this.missionManager!.missionState?.objectives ?? []
        return objectives.filter((objective) => objective.hasGivenReward)
    }

    getMissionObjectiveStatuses(): MissionObjectiveStatus[] {
        this.throwIfMissionManagerIsUndefined(
            this.getMissionObjectiveStatuses.name
        )

        const objectives = this.missionManager!.missionState?.objectives ?? []
        const context = this.missionObjectiveCriteriaContext()
        return objectives.map((objective) =>
            MissionObjectiveProgressService.calculateObjectiveStatus({
                objective,
                inBattleSquaddieManager:
                    this.missionManager!.inBattleSquaddieManager!,
                context,
            })
        )
    }

    getCurrentAffiliationTurn(): TMissionAffiliationTurn {
        this.throwIfMissionManagerIsUndefined(
            this.getCurrentAffiliationTurn.name
        )
        return this.missionManager!.missionState!.turn.missionAffiliationTurn
    }

    getCurrentTurnNumber(): number {
        this.throwIfMissionManagerIsUndefined(this.getCurrentTurnNumber.name)
        return this.missionManager!.missionState!.turn.turnCount
    }

    getSquaddiesWhoCanActThisPhase(): BattleSquaddieId[] {
        this.throwIfMissionManagerIsUndefined(
            this.getSquaddiesWhoCanActThisPhase.name
        )

        const currentAffiliationTurn = this.getCurrentAffiliationTurn()
        const affiliation =
            MissionTurnService.getSquaddieAffiliationForAffiliationTurn(
                currentAffiliationTurn
            )

        if (affiliation == undefined) {
            return []
        }

        const inBattleSquaddieManager =
            this.missionManager!.inBattleSquaddieManager
        if (inBattleSquaddieManager == undefined) {
            return []
        }

        const allSquaddiesOfAffiliation =
            inBattleSquaddieManager.getAllSquaddiesOfAffiliation(affiliation)

        return allSquaddiesOfAffiliation.filter((battleSquaddieId) =>
            inBattleSquaddieManager.canSquaddieAct({
                battleSquaddieId,
            })
        )
    }

    hasSquaddieActedThisTurn(battleSquaddieId: BattleSquaddieId): boolean {
        this.throwIfMissionManagerIsUndefined(
            this.hasSquaddieActedThisTurn.name
        )
        return this.missionManager!.hasSquaddieActedThisTurn(battleSquaddieId)
    }

    getSquaddieMidTurn(): BattleSquaddieId | undefined {
        this.throwIfMissionManagerIsUndefined(this.getSquaddieMidTurn.name)

        const affiliation =
            MissionTurnService.getSquaddieAffiliationForAffiliationTurn(
                this.getCurrentAffiliationTurn()
            )
        if (affiliation == undefined) {
            return undefined
        }

        return this.missionManager!.getSquaddieMidTurnForAffiliation(
            affiliation
        )
    }

    getSquaddieInfo(battleSquaddieId: BattleSquaddieId): SquaddieInfo {
        this.throwIfMissionManagerIsUndefined(this.getSquaddieInfo.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getSquaddieInfo.name
        )

        return this.missionManager!.inBattleSquaddieManager!.getSquaddieInfo(
            battleSquaddieId
        )
    }

    getMissionStatistics(): MissionStatistics {
        this.throwIfMissionManagerIsUndefined(this.getMissionStatistics.name)
        return (
            this.missionManager!.missionState?.missionStatistics ??
            MissionStatisticsService.new()
        )
    }

    getConsumableItems(
        battleSquaddieId: BattleSquaddieId
    ): Map<string, { numberOfUses: number }> {
        this.throwIfMissionManagerIsUndefined(this.getConsumableItems.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getConsumableItems.name
        )

        return this.missionManager!.inBattleSquaddieManager!.getConsumableItems(
            battleSquaddieId
        )
    }

    getDefeatedSquaddies(): BattleSquaddieId[] {
        this.throwIfMissionManagerIsUndefined(this.getDefeatedSquaddies.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getDefeatedSquaddies.name
        )

        const inBattleSquaddieManager =
            this.missionManager!.inBattleSquaddieManager!

        const allSquaddies = inBattleSquaddieManager.getAllSquaddies()

        return allSquaddies.filter((battleSquaddieId) =>
            inBattleSquaddieManager.isSquaddieDefeated(battleSquaddieId)
        )
    }

    markMissionObjectiveAsRewarded(objectiveId: string): void {
        this.throwIfMissionManagerIsUndefined(
            this.markMissionObjectiveAsRewarded.name
        )

        const objectives = this.missionManager!.missionState?.objectives ?? []
        const objective = objectives.find((obj) => obj.id === objectiveId)

        if (objective == undefined) {
            throw new Error(
                `[MissionEngine.${this.markMissionObjectiveAsRewarded.name}]: objective not found`
            )
        }

        if (objective.hasGivenReward) {
            return
        }

        const isComplete = MissionObjectiveService.isComplete(
            objective,
            this.missionManager!.inBattleSquaddieManager!,
            this.missionObjectiveCriteriaContext()
        )

        if (!isComplete) {
            throw new Error(
                `[MissionEngine.${this.markMissionObjectiveAsRewarded.name}]: objective is not complete`
            )
        }

        this.missionManager!.setMissionObjectiveAsRewarded(objectiveId)
    }

    getDebugFlags(): DebugFlags | undefined {
        this.throwIfMissionManagerIsUndefined(this.getDebugFlags.name)
        const missionState = this.missionManager!.missionState!
        return missionState.overrides?.debugFlags
    }

    setDebugFlag(flag: keyof DebugFlags, value: boolean): void {
        this.throwIfMissionManagerIsUndefined(this.setDebugFlag.name)
        const missionState = this.missionManager!.missionState!
        missionState.overrides = {
            ...missionState.overrides,
            debugFlags: DebugFlagsService.setFlag({
                debugFlags:
                    missionState.overrides?.debugFlags ??
                    DebugFlagsService.new(),
                flag,
                value,
            }),
        }
    }

    getChallengeModifierSetting(): ChallengeModifierSetting | undefined {
        this.throwIfMissionManagerIsUndefined(
            this.getChallengeModifierSetting.name
        )
        const missionState = this.missionManager!.missionState!
        return missionState.overrides?.challengeModifierSetting
    }

    setChallengeModifier(type: TChallengeModifierType, value: boolean): void {
        this.throwIfMissionManagerIsUndefined(this.setChallengeModifier.name)
        const missionState = this.missionManager!.missionState!
        missionState.overrides = {
            ...missionState.overrides,
            challengeModifierSetting: ChallengeModifierSettingService.setFlag({
                challengeModifierSetting:
                    missionState.overrides?.challengeModifierSetting ??
                    ChallengeModifierSettingService.new(),
                type,
                value,
            }),
        }
    }

    registerMovieManager(movieManager: MovieManager): void {
        this.throwIfMissionManagerIsUndefined(this.registerMovieManager.name)
        this.missionManager!.movieManager = movieManager
    }

    registerMovie(movie: Movie): void {
        this.throwIfMissionManagerIsUndefined(this.registerMovie.name)
        if (this.missionManager!.movieManager == undefined) {
            this.missionManager!.movieManager = new MovieManager()
        }
        this.missionManager!.movieManager.add(movie)
    }

    playMovie(movie: Movie): void {
        if (this.isMoviePlaying()) {
            this.queuedMovies.push(movie)
            return
        }

        this.activeMovieEngine = new MovieEngine(movie)
        this.recentMovieEvents = [MissionMovieEvent.MOVIE_STARTED]
    }

    getRecentMovieEvents(): TMissionMovieEvent[] {
        return [...this.recentMovieEvents]
    }

    isMoviePlaying(): boolean {
        return (
            this.activeMovieEngine?.status().state === MovieEngineState.PLAYING
        )
    }

    isCampaignSquaddieDeploymentInProgress(): boolean {
        return (
            this.missionManager?.isCampaignSquaddieDeploymentInProgress() ??
            false
        )
    }

    processMovieCommand(command: TMovieEngineCommand): void {
        this.activeMovieEngine?.processCommand(command)
        this.recordMovieCompleteAndResumePhaseAdvance()
    }

    selectMovieDecision(decisionId: string): MovieDecisionResult {
        if (!this.activeMovieEngine) {
            return {
                isValid: false,
                rejection: {
                    reason: MovieDecisionRejectionReason.NO_MOVIE_PLAYING,
                },
            }
        }
        const result = this.activeMovieEngine.selectDecision(decisionId)
        this.recordMovieCompleteAndResumePhaseAdvance()
        return result
    }

    tickMovie(elapsedMs: number): void {
        this.activeMovieEngine?.tick(elapsedMs)
        this.recordMovieCompleteAndResumePhaseAdvance()
    }

    getMovieStatus(): ReturnType<MovieEngine["status"]> | undefined {
        return this.activeMovieEngine?.status()
    }

    getTextSubstitutionTokens(): Record<TMissionTextSubstitutionToken, number> {
        this.throwIfMissionManagerIsUndefined(
            this.getTextSubstitutionTokens.name
        )
        const missionState = this.missionManager!.missionState!
        const missionStatistics =
            missionState.missionStatistics ?? MissionStatisticsService.new()

        return {
            [MissionTextSubstitutionToken.TURN_COUNT]:
                missionState.turn.turnCount,
            [MissionTextSubstitutionToken.DAMAGE_DEALT_BY_PLAYER_TEAM]:
                missionStatistics.damageDealtByPlayerTeam,
            [MissionTextSubstitutionToken.DAMAGE_TAKEN_BY_PLAYER_TEAM]:
                missionStatistics.damageTakenByPlayerTeam,
            [MissionTextSubstitutionToken.DAMAGE_ABSORBED_BY_PLAYER_TEAM]:
                missionStatistics.damageAbsorbedByPlayerTeam,
            [MissionTextSubstitutionToken.HEALING_RECEIVED_BY_PLAYER_TEAM]:
                missionStatistics.healingReceivedByPlayerTeam,
            [MissionTextSubstitutionToken.CRITICAL_HITS_DEALT_BY_PLAYER_TEAM]:
                missionStatistics.criticalHitsDealtByPlayerTeam,
            [MissionTextSubstitutionToken.CRITICAL_HITS_TAKEN_BY_PLAYER_TEAM]:
                missionStatistics.criticalHitsTakenByPlayerTeam,
        }
    }

    previewReadiedActionAndForecastResults(): SerializedForecastedActionResult[] {
        this.throwIfMissionManagerIsUndefined(
            this.previewReadiedActionAndForecastResults.name
        )
        this.throwIfReadiedActionIsUndefined(
            this.previewReadiedActionAndForecastResults.name
        )

        const forecastedActionResults =
            this.missionManager!.previewActionResults({
                actor: this.readiedAction!.actor,
                targets: this.readiedAction!.targets,
                action: this.readiedAction!.action,
            })

        return forecastedActionResults.map(
            SquaddieActionResultCalculator.serializeForecastedActionResult
        )
    }

    forecastUndoAvailabilityForReadiedAction(): UndoAvailability {
        this.throwIfMissionManagerIsUndefined(
            this.forecastUndoAvailabilityForReadiedAction.name
        )
        this.throwIfReadiedActionIsUndefined(
            this.forecastUndoAvailabilityForReadiedAction.name
        )

        const reason =
            this.undoBlockedReasonForReadiedAction() ??
            this.noHumanSquaddieCanActAfterReadiedActionReason()
        return reason == null ? { canUndo: true } : { canUndo: false, reason }
    }

    private undoBlockedReasonForReadiedAction(): TSquaddieTurnActionRecordUndoBlockedReason | null {
        const { actor, targets, action } = this.readiedAction!
        return SquaddieTurnActionRecordService.calculateUndoBlockedReasonForAction(
            {
                actor,
                targets,
                squaddieAffiliations: this.squaddieAffiliationsForSquaddies([
                    actor,
                    ...targets,
                ]),
                squaddieAction: this.missionManager!.squaddieActionManager?.get(
                    action.id
                ),
            }
        )
    }

    private noHumanSquaddieCanActAfterReadiedActionReason(): TSquaddieTurnActionRecordUndoBlockedReason | null {
        const actor = this.readiedAction!.actor
        if (this.canAnotherHumanControlledSquaddieAct(actor)) return null

        return this.couldReadiedActionExhaustActor()
            ? SquaddieTurnActionRecordUndoBlockedReason.NO_HUMAN_SQUADDIE_CAN_ACT_AFTERWARD
            : null
    }

    private canAnotherHumanControlledSquaddieAct(
        actor: BattleSquaddieId
    ): boolean {
        return this.getHumanControlledSquaddiesWhoCanActThisPhase().some(
            (humanControlledSquaddieId) =>
                !BattleSquaddieIdService.isSameSquaddie(
                    humanControlledSquaddieId,
                    actor
                )
        )
    }

    private couldReadiedActionExhaustActor(): boolean {
        const actor = this.readiedAction!.actor
        const currentActionPoints =
            this.getSquaddieInfo(actor).currentActionPoints

        return this.missionManager!.previewActionResults(this.readiedAction!)
            .map(({ squaddieActionResults }) =>
                SquaddieActionResultService.calculateActionPointChangeForSquaddie(
                    squaddieActionResults,
                    actor
                )
            )
            .some(
                (actionPointChange) =>
                    currentActionPoints + actionPointChange <= 0
            )
    }

    canUndoLastPlayerUndoableAction(): LastActionUndoAvailability {
        this.throwIfMissionManagerIsUndefined(
            this.canUndoLastPlayerUndoableAction.name
        )

        const squaddieTurnActionRecord =
            this.missionManager!.getLastSquaddieTurnActionRecord()
        if (squaddieTurnActionRecord == undefined) {
            return {
                canUndo: false,
                reason: SquaddieTurnActionRecordUndoBlockedReason.NO_ACTION_TO_UNDO,
            }
        }

        const reason = this.undoBlockedReasonForActionRecord(
            squaddieTurnActionRecord
        )
        return reason == null
            ? { canUndo: true, actionToUndo: squaddieTurnActionRecord }
            : { canUndo: false, reason }
    }

    undoLastPlayerUndoableAction(): UndoResult {
        this.throwIfMissionManagerIsUndefined(
            this.undoLastPlayerUndoableAction.name
        )

        const lastActionUndoAvailability =
            this.canUndoLastPlayerUndoableAction()
        if (!lastActionUndoAvailability.canUndo) {
            return { success: false, reason: lastActionUndoAvailability.reason }
        }

        const { actionToUndo } = lastActionUndoAvailability
        const reversingResults = actionToUndo.results.map((result) =>
            SquaddieActionResultCalculator.reverseResult(result)
        )

        this.missionManager!.undoLastAction({ reversingResults })

        return { success: true, removedAction: actionToUndo }
    }

    private undoBlockedReasonForActionRecord(
        squaddieTurnActionRecord: SquaddieTurnActionRecord
    ): TSquaddieTurnActionRecordUndoBlockedReason | null {
        return SquaddieTurnActionRecordService.calculateUndoBlockedReasonForActionRecord(
            {
                squaddieTurnActionRecord,
                squaddieAffiliations: this.squaddieAffiliationsForSquaddies(
                    SquaddieActionResultService.battleSquaddieIds(
                        squaddieTurnActionRecord.results
                    )
                ),
                squaddieAction: this.missionManager!.squaddieActionManager?.get(
                    squaddieTurnActionRecord.action.id
                ),
            }
        )
    }

    private squaddieAffiliationsForSquaddies(
        battleSquaddieIds: BattleSquaddieId[]
    ): Map<string, TSquaddieAffiliation> {
        return new Map(
            battleSquaddieIds.map((battleSquaddieId) => [
                SquaddieIdConverterService.squaddieIdToKey(battleSquaddieId),
                this.missionManager!.getSquaddieAffiliation(battleSquaddieId),
            ])
        )
    }

    endSquaddieTurn(
        battleSquaddieId: BattleSquaddieId
    ): SerializedActionResult {
        this.throwIfMissionManagerIsUndefined(this.endSquaddieTurn.name)
        this.ensureDefaultEndTurnActionIsRegistered()

        const readyActionValidity = this.readyAction({
            actor: battleSquaddieId,
            targets: [battleSquaddieId],
            action: { id: DEFAULT_END_TURN_ACTION_ID },
        })
        if (!readyActionValidity.isValid) {
            throw new Error(
                `[MissionEngine.endSquaddieTurn]: cannot end this squaddie's turn: ${readyActionValidity.rejection.reason}`
            )
        }

        return this.useActionAndGetResults()
    }

    private recordMovieCompleteAndResumePhaseAdvance(): void {
        if (!this.activeMovieEngine) return
        if (this.activeMovieEngine.status().state === MovieEngineState.PLAYING)
            return
        if (this.recentMovieEvents.includes(MissionMovieEvent.MOVIE_COMPLETE))
            return
        this.recentMovieEvents = [
            ...this.recentMovieEvents,
            MissionMovieEvent.MOVIE_COMPLETE,
        ]

        if (this.playNextQueuedMovie()) return

        this.autoAdvanceThroughBookendAffiliationTurns()
    }

    private playNextQueuedMovie(): boolean {
        const nextQueuedMovie = this.queuedMovies.shift()
        if (!nextQueuedMovie) return false

        this.playMovie(nextQueuedMovie)
        return true
    }

    private triggerPlayMovieReward(reward: MissionObjectiveReward): boolean {
        if (reward.type !== MissionObjectiveRewardType.PLAY_MOVIE) return false
        const movieManager = this.missionManager!.movieManager
        if (!movieManager) return false

        const movie = movieManager.get(reward.movieId)
        this.playMovie(movie)
        return true
    }

    private triggerSetChallengeModifierReward(
        reward: MissionObjectiveReward
    ): boolean {
        if (reward.type !== MissionObjectiveRewardType.SET_CHALLENGE_MODIFIER)
            return false
        this.setChallengeModifier(reward.challengeModifierType, reward.value)
        return true
    }

    checkAndTriggerObjectiveRewards(): void {
        if (!this.missionManager) return

        const missionObjectiveCriteriaContext =
            this.missionObjectiveCriteriaContext()
        const objectivesWithoutReward =
            this.missionManager.calculateCompletedButNotRewardedMissionObjectives(
                missionObjectiveCriteriaContext
            )

        for (const objective of objectivesWithoutReward) {
            if (objective.hasTriggeredRewards) continue
            if (this.triggerRewards(objective)) {
                this.recordTriggeredRewards(objective)
            }
        }
    }

    private recordTriggeredRewards(objective: MissionObjective): void {
        if (MissionObjectiveService.endsMission(objective)) {
            this.missionManager!.setMissionObjectiveRewardsAsTriggered(
                objective.id
            )
            return
        }
        this.missionManager!.setMissionObjectiveAsRewarded(objective.id)
    }

    private triggerRewards(objective: MissionObjective): boolean {
        const triggeredRewards = objective.rewards.filter((reward) =>
            this.triggerReward(reward)
        )
        return triggeredRewards.length > 0
    }

    private triggerReward(reward: MissionObjectiveReward): boolean {
        return (
            this.triggerPlayMovieReward(reward) ||
            this.triggerSetChallengeModifierReward(reward)
        )
    }

    private isWaitingForHostToEndMission(): boolean {
        if (!this.missionManager?.missionState) return false
        return this.getCompletedTerminalButNotRewardedObjectives().length > 0
    }

    private autoAdvanceThroughBookendAffiliationTurns(): void {
        if (!this.missionManager) return

        this.recentPhaseTransitions = []
        this.recentTransitionResults = []

        for (let i = 0; i < MAX_PHASE_TRANSITIONS; i++) {
            if (this.isDone()) return
            if (this.isMoviePlaying()) return
            if (this.isWaitingForHostToEndMission()) return
            if (this.mustWaitForCurrentAffiliationTurn()) return

            this.advanceOnePhaseAndTriggerRewards()
        }
    }

    private mustWaitForCurrentAffiliationTurn(): boolean {
        return (
            MissionTurnService.isActiveTurnPhase(
                this.getCurrentAffiliationTurn()
            ) && !this.canSkipAffiliationTurn()
        )
    }

    private advanceOnePhaseAndTriggerRewards(): void {
        const phaseResults = this.missionManager!.transitionToNextPhase()
        this.recentTransitionResults.push(
            ...phaseResults.map(SquaddieActionResultService.serialize)
        )
        this.recentPhaseTransitions.push(this.getCurrentAffiliationTurn())

        this.checkAndTriggerObjectiveRewards()
    }

    private canSkipAffiliationTurn(): boolean {
        while (true) {
            if (
                this.getHumanControlledSquaddiesWhoCanActThisPhase().length > 0
            ) {
                return false
            }

            const squaddiesWhoCanAct = this.getSquaddiesWhoCanActThisPhase()
            if (squaddiesWhoCanAct.length === 0) {
                return true
            }

            const actionPreloaded = this.prepareNextAiAction(
                squaddiesWhoCanAct[0]
            )
            if (actionPreloaded) return false
        }
    }

    private getHumanControlledSquaddiesWhoCanActThisPhase(): BattleSquaddieId[] {
        const missionState = this.missionManager?.missionState
        return this.getSquaddiesWhoCanActThisPhase().filter(
            (battleSquaddieId) => {
                const affiliation =
                    this.missionManager!.getSquaddieAffiliation(
                        battleSquaddieId
                    )
                const controllerType =
                    TurnControllerService.getControllerTypeForSquaddie({
                        battleSquaddieId,
                        affiliation,
                        squaddieOverrides:
                            missionState?.overrides?.controllerType?.squaddie,
                        affiliationOverrides:
                            missionState?.overrides?.controllerType
                                ?.affiliation,
                    })
                return controllerType === TurnControllerType.HUMAN
            }
        )
    }

    private ensureDefaultEndTurnActionIsRegistered(): void {
        if (
            this.missionManager!.squaddieActionManager &&
            !this.missionManager!.squaddieActionManager.has(
                DEFAULT_END_TURN_ACTION_ID
            )
        ) {
            this.missionManager!.squaddieActionManager.addOrUpdate(
                SquaddieActionService.defaultEndTurn()
            )
        }
    }

    private prepareNextAiAction(battleSquaddieId: BattleSquaddieId): boolean {
        this.ensureDefaultEndTurnActionIsRegistered()

        const missionState = this.missionManager?.missionState
        const affiliation =
            this.missionManager!.getSquaddieAffiliation(battleSquaddieId)

        if (
            missionState?.overrides?.debugFlags?.enemyAlwaysEndsTheirTurn &&
            affiliation === SquaddieAffiliation.ENEMY
        ) {
            this.missionManager!.useActionAndGetResults({
                actor: battleSquaddieId,
                targets: [battleSquaddieId],
                action: { id: DEFAULT_END_TURN_ACTION_ID },
                rollGenerator: this.rollGenerator,
            })
            return false
        }

        const strategy =
            StrategyControllerService.getStrategyForSquaddie({
                battleSquaddieId,
                affiliation,
                overrides: missionState?.overrides?.strategy,
            }) ?? defaultStrategyByAffiliation[affiliation]

        const decidedAction = strategy?.decideAction({
            actorBattleSquaddieId: battleSquaddieId,
            inBattleSquaddieManager:
                this.missionManager!.inBattleSquaddieManager!,
            squaddieActionManager: this.missionManager!.squaddieActionManager!,
            coordinateMapCollectionManager:
                this.missionManager!.coordinateMapCollectionManager!,
            mapId: missionState!.mapId,
        })

        if (decidedAction != undefined) {
            this.readiedAction = decidedAction
            return true
        }

        this.missionManager!.useActionAndGetResults({
            actor: battleSquaddieId,
            targets: [battleSquaddieId],
            action: { id: DEFAULT_END_TURN_ACTION_ID },
            rollGenerator: this.rollGenerator,
        })
        return false
    }

    getRecentTransitionResults(): SerializedSquaddieActionResult[] {
        return [...this.recentTransitionResults]
    }

    transitionToNextPhase(): SerializedSquaddieActionResult[] {
        this.throwIfMissionManagerIsUndefined(this.transitionToNextPhase.name)

        this.recentPhaseTransitions = []
        this.recentTransitionResults = []

        this.advanceOnePhaseAndTriggerRewards()

        return [...this.recentTransitionResults]
    }

    getSquaddieActionValidity(actor: BattleSquaddieId): SquaddieActionValidity {
        this.throwIfMissionManagerIsUndefined(
            this.getSquaddieActionValidity.name
        )
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getSquaddieActionValidity.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.getSquaddieActionValidity.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getSquaddieActionValidity.name
        )

        return SquaddieActionValidationService.categorizeSquaddieActions({
            actor,
            managers: {
                inBattleSquaddieManager:
                    this.missionManager!.inBattleSquaddieManager!,
                squaddieActionManager:
                    this.missionManager!.squaddieActionManager!,
                coordinateMapCollectionManager:
                    this.missionManager!.coordinateMapCollectionManager!,
            },
            map: { mapId: this.missionManager!.missionState!.mapId },
        })
    }

    getAimCoordinatesForAction({
        actor,
        actionId,
    }: {
        actor: BattleSquaddieId
        actionId: string
    }): AimCoordinateResult[] {
        this.throwIfMissionManagerIsUndefined(
            this.getAimCoordinatesForAction.name
        )
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getAimCoordinatesForAction.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.getAimCoordinatesForAction.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getAimCoordinatesForAction.name
        )

        return calculateAimCoordinateResults({
            actor,
            action: { id: actionId },
            managers: {
                inBattleSquaddieManager:
                    this.missionManager!.inBattleSquaddieManager!,
                squaddieActionManager:
                    this.missionManager!.squaddieActionManager!,
                coordinateMapCollectionManager:
                    this.missionManager!.coordinateMapCollectionManager!,
            },
            map: { mapId: this.missionManager!.missionState!.mapId },
        })
    }

    getTargetsForAimCoordinate({
        actor,
        actionId,
        aimCoordinate,
    }: {
        actor: BattleSquaddieId
        actionId: string
        aimCoordinate: OffsetCoordinate
    }): BattleSquaddieId[] {
        this.throwIfMissionManagerIsUndefined(
            this.getTargetsForAimCoordinate.name
        )
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getTargetsForAimCoordinate.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.getTargetsForAimCoordinate.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getTargetsForAimCoordinate.name
        )

        const aimCoordinates = calculateAimCoordinateResults({
            actor,
            action: { id: actionId },
            managers: {
                inBattleSquaddieManager:
                    this.missionManager!.inBattleSquaddieManager!,
                squaddieActionManager:
                    this.missionManager!.squaddieActionManager!,
                coordinateMapCollectionManager:
                    this.missionManager!.coordinateMapCollectionManager!,
            },
            map: { mapId: this.missionManager!.missionState!.mapId },
        })

        const match = aimCoordinates.find(
            (entry) =>
                entry.aimCoordinate.row === aimCoordinate.row &&
                entry.aimCoordinate.col === aimCoordinate.col
        )
        return match?.targetIds ?? []
    }

    getMovementOptionsWithCosts(
        actor: BattleSquaddieId,
        options?: ReachablePreviewQueryOptions
    ): MovementDestinationWithCost[] {
        this.throwIfMissionManagerIsUndefined(
            this.getMovementOptionsWithCosts.name
        )
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getMovementOptionsWithCosts.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.getMovementOptionsWithCosts.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getMovementOptionsWithCosts.name
        )
        return this.missionManager!.getMovementOptionsWithCosts(actor, options)
    }

    getActionableCoordinates(
        actor: BattleSquaddieId,
        options?: ReachablePreviewQueryOptions
    ): ActionableCoordinate[] {
        this.throwIfMissionManagerIsUndefined(
            this.getActionableCoordinates.name
        )
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getActionableCoordinates.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.getActionableCoordinates.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getActionableCoordinates.name
        )
        return this.missionManager!.getActionableCoordinates(actor, options)
    }

    getTargetDestinationsForAction(
        actor: BattleSquaddieId,
        actionId: string,
        options?: ReachablePreviewQueryOptions
    ): MovementDestinationWithCost[] {
        this.throwIfMissionManagerIsUndefined(
            this.getTargetDestinationsForAction.name
        )
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getTargetDestinationsForAction.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.getTargetDestinationsForAction.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getTargetDestinationsForAction.name
        )
        return this.missionManager!.getTargetDestinationsForAction(
            actor,
            actionId,
            options
        )
    }

    getReachableActionTargets(
        actor: BattleSquaddieId,
        options?: ReachablePreviewQueryOptions
    ): ReachableActionTarget[] {
        this.throwIfMissionManagerIsUndefined(
            this.getReachableActionTargets.name
        )
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getReachableActionTargets.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.getReachableActionTargets.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getReachableActionTargets.name
        )
        return this.missionManager!.getReachableActionTargets(actor, options)
    }

    getRequiredDecisionsForAction(actionId: string): {
        requiresSpecificTarget: boolean
        requiresAimCoordinate: boolean
        requiresTargetDestination: boolean
        actorIsAimCoordinate: boolean
    } {
        this.throwIfMissionManagerIsUndefined(
            this.getRequiredDecisionsForAction.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.getRequiredDecisionsForAction.name
        )
        const squaddieAction =
            this.missionManager!.squaddieActionManager!.get(actionId)
        return SquaddieActionService.getRequiredDecisions(squaddieAction)
    }

    getMapDimensions(): { width: number; height: number } {
        this.throwIfMissionManagerIsUndefined(this.getMapDimensions.name)
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getMapDimensions.name
        )

        const mapId = this.missionManager!.missionState!.mapId
        return this.missionManager!.coordinateMapCollectionManager!.getMapDimensions(
            mapId
        )
    }

    getMapOverview(): MapOverview {
        this.throwIfMissionManagerIsUndefined(this.getMapOverview.name)
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getMapOverview.name
        )

        const mapId = this.missionManager!.missionState!.mapId
        const coordinateMap =
            this.missionManager!.coordinateMapCollectionManager!.getMapById(
                mapId
            )

        const height = coordinateMap.coordinates.length
        const width = coordinateMap.coordinates[0].length

        const tiles: MapTileInfo[][] = coordinateMap.coordinates.map((row) =>
            row.map((mapTile) => ({
                row: mapTile.row,
                col: mapTile.col,
                movementCost: mapTile.movementCost,
                canStop: mapTile.canStop,
                battleSquaddieId: mapTile.battleSquaddieId
                    ? { ...mapTile.battleSquaddieId }
                    : undefined,
            }))
        )

        return { width, height, tiles }
    }

    getTerrainAtCoordinate(coordinate: OffsetCoordinate): {
        movementCost: number | undefined
        canStop: boolean
    } {
        this.throwIfMissionManagerIsUndefined(this.getTerrainAtCoordinate.name)
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getTerrainAtCoordinate.name
        )

        const mapId = this.missionManager!.missionState!.mapId
        return this.missionManager!.coordinateMapCollectionManager!.getMovementPropertiesAtCoordinate(
            {
                id: mapId,
                row: coordinate.row,
                col: coordinate.col,
            }
        )
    }

    getAllSquaddiePositions(): SquaddiePosition[] {
        this.throwIfMissionManagerIsUndefined(this.getAllSquaddiePositions.name)
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getAllSquaddiePositions.name
        )

        const mapId = this.missionManager!.missionState!.mapId
        return this.missionManager!.coordinateMapCollectionManager!.getAllSquaddieCoordinatesOnMap(
            mapId
        )
    }

    getSquaddiePosition(
        battleSquaddieId: BattleSquaddieId
    ): OffsetMaybeOffmapCoordinate | undefined {
        this.throwIfMissionManagerIsUndefined(this.getSquaddiePosition.name)
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getSquaddiePosition.name
        )

        const mapId = this.missionManager!.missionState!.mapId
        return this.missionManager!.coordinateMapCollectionManager!.getSquaddieCoordinate(
            {
                mapId,
                battleSquaddieId,
            }
        )
    }

    getSquaddieAtCoordinate(
        coordinate: OffsetCoordinate
    ): BattleSquaddieId | undefined {
        this.throwIfMissionManagerIsUndefined(this.getSquaddieAtCoordinate.name)
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getSquaddieAtCoordinate.name
        )

        const mapId = this.missionManager!.missionState!.mapId
        return this.missionManager!.coordinateMapCollectionManager!.getSquaddieAtCoordinate(
            {
                mapId,
                coordinate,
            }
        )
    }

    getActionById(actionId: string): SquaddieAction {
        this.throwIfMissionManagerIsUndefined(this.getActionById.name)
        this.throwIfSquaddieActionManagerIsUndefined(this.getActionById.name)

        return this.missionManager!.squaddieActionManager!.get(actionId)
    }

    reloadMissionStateFromJson(data: unknown): MissionStateLoadResult {
        this.throwIfMissionManagerIsUndefined(
            this.reloadMissionStateFromJson.name
        )
        return this.missionManager!.reloadMissionStateFromJson(data)
    }

    loadMissionFromJson(data: MissionJsonData): MissionLoadResult {
        this.missionManager ??= new MissionManager()
        return this.missionManager.loadMissionFromJson(data)
    }

    finalizeLoadingMission(): FinalizeLoadingMissionResult {
        const validation = this.missionManager?.validate() ?? {
            isValid: false,
            errors: [
                `[MissionEngine.${this.finalizeLoadingMission.name}]: missionManager is undefined`,
            ],
        }
        if (!validation.isValid) {
            return { isValid: false, missionFileErrors: validation.errors }
        }
        if (
            !this.missionManager!.hasPendingCampaignSquaddieDeploymentCoordinates()
        ) {
            this.missionManager!.deployRequiredSquaddies()
            return { isValid: true }
        }
        const rejection = this.calculateFinalizeLoadingMissionRejection()
        if (rejection != undefined) {
            return { isValid: false, rejection }
        }
        this.missionManager!.beginCampaignSquaddieDeployment()
        return { isValid: true }
    }

    private calculateFinalizeLoadingMissionRejection():
        | FinalizeLoadingMissionRejection
        | undefined {
        const attributeSheetsNotFound =
            this.missionManager!.calculateCampaignSquaddieAttributeSheetsNotFound()
        if (attributeSheetsNotFound.length > 0) {
            return {
                reason: FinalizeLoadingMissionRejectionReason.CAMPAIGN_SQUADDIE_ATTRIBUTE_SHEET_NOT_FOUND,
                attributeSheetsNotFound,
            }
        }
        if (!this.missionManager!.canCampaignSquaddieDeploymentBegin()) {
            return {
                reason: FinalizeLoadingMissionRejectionReason.NO_PLAYER_SQUADDIE_CAN_DEPLOY,
            }
        }
        return undefined
    }

    getCampaignDeploymentStatus(): ReturnType<
        MissionManager["getCampaignDeploymentStatus"]
    > {
        this.throwIfMissionManagerIsUndefined(
            this.getCampaignDeploymentStatus.name
        )
        return this.missionManager!.getCampaignDeploymentStatus()
    }

    deployCampaignSquaddie({
        coordinateId,
        campaignSquaddieId,
    }: {
        coordinateId: string
        campaignSquaddieId: string
    }): CampaignSquaddieDeploymentResult {
        this.throwIfMissionManagerIsUndefined(this.deployCampaignSquaddie.name)
        this.throwIfCampaignSquaddieDeploymentIsNotInProgress(
            this.deployCampaignSquaddie.name
        )
        const rejection =
            this.calculateUnknownCoordinateRejection([coordinateId]) ??
            this.calculateUnknownCampaignSquaddieRejection(campaignSquaddieId)
        if (rejection != undefined) return { isValid: false, rejection }

        this.missionManager!.deployCampaignSquaddie({
            coordinateId,
            campaignSquaddieId,
        })
        return { isValid: true }
    }

    undeployCampaignSquaddie(
        coordinateId: string
    ): CampaignSquaddieDeploymentResult {
        this.throwIfMissionManagerIsUndefined(
            this.undeployCampaignSquaddie.name
        )
        this.throwIfCampaignSquaddieDeploymentIsNotInProgress(
            this.undeployCampaignSquaddie.name
        )
        const rejection = this.calculateUnknownCoordinateRejection([
            coordinateId,
        ])
        if (rejection != undefined) return { isValid: false, rejection }

        this.missionManager!.undeployCampaignSquaddie(coordinateId)
        return { isValid: true }
    }

    swapCampaignSquaddieDeployment({
        coordinateIdA,
        coordinateIdB,
    }: {
        coordinateIdA: string
        coordinateIdB: string
    }): CampaignSquaddieDeploymentResult {
        this.throwIfMissionManagerIsUndefined(
            this.swapCampaignSquaddieDeployment.name
        )
        this.throwIfCampaignSquaddieDeploymentIsNotInProgress(
            this.swapCampaignSquaddieDeployment.name
        )
        const rejection = this.calculateUnknownCoordinateRejection([
            coordinateIdA,
            coordinateIdB,
        ])
        if (rejection != undefined) return { isValid: false, rejection }

        this.missionManager!.swapCampaignSquaddieDeployment({
            coordinateIdA,
            coordinateIdB,
        })
        return { isValid: true }
    }

    private calculateUnknownCoordinateRejection(
        coordinateIds: string[]
    ): CampaignSquaddieDeploymentRejection | undefined {
        const unknownCoordinateId = coordinateIds.find(
            (coordinateId) =>
                !this.missionManager!.hasCampaignSquaddieDeploymentCoordinate(
                    coordinateId
                )
        )
        if (unknownCoordinateId == undefined) return undefined
        return {
            reason: CampaignSquaddieDeploymentRejectionReason.UNKNOWN_COORDINATE_ID,
            coordinateId: unknownCoordinateId,
        }
    }

    private calculateUnknownCampaignSquaddieRejection(
        campaignSquaddieId: string
    ): CampaignSquaddieDeploymentRejection | undefined {
        if (this.missionManager!.hasCampaignSquaddie(campaignSquaddieId))
            return undefined
        return {
            reason: CampaignSquaddieDeploymentRejectionReason.UNKNOWN_CAMPAIGN_SQUADDIE_ID,
            campaignSquaddieId,
        }
    }

    finalizeCampaignSquaddieDeploymentAndStartMission(): void {
        this.throwIfMissionManagerIsUndefined(
            this.finalizeCampaignSquaddieDeploymentAndStartMission.name
        )
        this.missionManager!.finalizeCampaignSquaddieDeploymentAndStartMission()
    }

    getArmyMissionResult(): ArmyMissionResult | undefined {
        this.throwIfMissionManagerIsUndefined(this.getArmyMissionResult.name)
        return this.missionManager!.getArmyMissionResult()
    }

    getInjuredCampaignSquaddies(): CampaignSquaddie[] {
        this.throwIfMissionManagerIsUndefined(
            this.getInjuredCampaignSquaddies.name
        )
        return this.missionManager!.getInjuredCampaignSquaddies()
    }

    getOutOfBattleSquaddieDetails(
        outOfBattleSquaddieId: string
    ): ReturnType<OutOfBattleSquaddieManager["getSquaddie"]> {
        this.throwIfMissionManagerIsUndefined(
            this.getOutOfBattleSquaddieDetails.name
        )
        this.throwIfOutOfBattleSquaddieManagerIsUndefined(
            this.getOutOfBattleSquaddieDetails.name
        )
        return this.missionManager!.outOfBattleSquaddieManager!.getSquaddie(
            outOfBattleSquaddieId
        )
    }

    serialize(): SerializedMissionEngine {
        return {
            missionState: this.missionManager?.missionState
                ? MissionStateService.serialize(
                      this.missionManager.missionState
                  )
                : undefined,
            inBattleSquaddieCollection: this.missionManager
                ?.inBattleSquaddieManager
                ? this.missionManager.inBattleSquaddieManager.serialize()
                : undefined,
            coordinateMaps: this.missionManager?.coordinateMapCollectionManager
                ? this.missionManager.coordinateMapCollectionManager.serialize()
                : undefined,
            squaddieActions: this.missionManager?.squaddieActionManager
                ? this.missionManager.squaddieActionManager.serialize()
                : undefined,
            readiedAction: this.readiedAction
                ? ReadiedActionService.serialize(this.readiedAction)
                : undefined,
            rollGeneratorQueue: this.rollGenerator.getQueue(),
            actionResults: this.actionResults
                ? ActionResultService.serialize(this.actionResults)
                : undefined,
            recentPhaseTransitions: [...this.recentPhaseTransitions],
            recentTransitionResults: [...this.recentTransitionResults],
        }
    }

    static safeDeserialize(
        data: unknown,
        outOfBattleSquaddieManager: OutOfBattleSquaddieManager
    ): MissionEngineSafeDeserializeResult {
        const savedMissionEngine =
            SavedMissionEngineService.safeDeserialize(data)
        if (!savedMissionEngine.isValid) return savedMissionEngine
        return {
            isValid: true,
            missionEngine: MissionEngine.newFromSave({
                savedMissionEngineParts:
                    savedMissionEngine.savedMissionEngineParts,
                outOfBattleSquaddieManager,
            }),
        }
    }

    private static newFromSave({
        savedMissionEngineParts,
        outOfBattleSquaddieManager,
    }: {
        savedMissionEngineParts: SavedMissionEngineParts
        outOfBattleSquaddieManager: OutOfBattleSquaddieManager
    }): MissionEngine {
        const engine = new MissionEngine(
            MissionEngine.missionManagerFromSavedParts({
                savedMissionEngineParts,
                outOfBattleSquaddieManager,
            }),
            new RollGenerator(savedMissionEngineParts.rollGeneratorQueue)
        )

        if (savedMissionEngineParts.readiedAction != undefined) {
            engine.readiedAction = ReadiedActionService.deserialize(
                savedMissionEngineParts.readiedAction as SerializedReadiedAction
            )
        }

        if (savedMissionEngineParts.actionResults != undefined) {
            engine.actionResults = ActionResultService.deserialize(
                savedMissionEngineParts.actionResults as SerializedActionResult
            )
        }

        engine.recentPhaseTransitions =
            savedMissionEngineParts.recentPhaseTransitions as TMissionAffiliationTurn[]
        engine.recentTransitionResults =
            savedMissionEngineParts.recentTransitionResults as SerializedSquaddieActionResult[]

        return engine
    }

    private static missionManagerFromSavedParts({
        savedMissionEngineParts,
        outOfBattleSquaddieManager,
    }: {
        savedMissionEngineParts: SavedMissionEngineParts
        outOfBattleSquaddieManager: OutOfBattleSquaddieManager
    }): MissionManager {
        const { inBattleSquaddieCollection } = savedMissionEngineParts
        return new MissionManager({
            missionState: savedMissionEngineParts.missionState,
            inBattleSquaddieManager:
                inBattleSquaddieCollection &&
                new InBattleSquaddieManager(
                    inBattleSquaddieCollection,
                    outOfBattleSquaddieManager
                ),
            coordinateMapCollectionManager:
                savedMissionEngineParts.coordinateMapCollectionManager,
            squaddieActionManager:
                savedMissionEngineParts.squaddieActionManager,
        })
    }

    private throwIfCampaignSquaddieDeploymentIsNotInProgress(
        callingFunction: string
    ): void {
        if (!this.isCampaignSquaddieDeploymentInProgress()) {
            throw new Error(
                `[MissionEngine.${callingFunction}]: campaign squaddie deployment is not in progress`
            )
        }
    }

    private throwIfMissionManagerIsUndefined(callingFunction: string): void {
        if (this.missionManager == undefined) {
            throw new Error(
                `[MissionEngine.${callingFunction}]: missionManager is undefined`
            )
        }
    }

    private throwIfReadiedActionIsUndefined(callingFunction: string): void {
        if (this.readiedAction == undefined) {
            throw new Error(
                `[MissionEngine.${callingFunction}]: readiedAction is undefined`
            )
        }
    }

    private throwIfInBattleSquaddieManagerIsUndefined(
        callingFunction: string
    ): void {
        if (this.missionManager?.inBattleSquaddieManager == undefined) {
            throw new Error(
                `[MissionEngine.${callingFunction}]: inBattleSquaddieManager is undefined`
            )
        }
    }

    private throwIfSquaddieActionManagerIsUndefined(
        callingFunction: string
    ): void {
        if (this.missionManager?.squaddieActionManager == undefined) {
            throw new Error(
                `[MissionEngine.${callingFunction}]: squaddieActionManager is undefined`
            )
        }
    }

    private throwIfCoordinateMapCollectionManagerIsUndefined(
        callingFunction: string
    ): void {
        if (this.missionManager?.coordinateMapCollectionManager == undefined) {
            throw new Error(
                `[MissionEngine.${callingFunction}]: coordinateMapCollectionManager is undefined`
            )
        }
    }

    private throwIfOutOfBattleSquaddieManagerIsUndefined(
        callingFunction: string
    ): void {
        if (this.missionManager?.outOfBattleSquaddieManager == undefined) {
            throw new Error(
                `[MissionEngine.${callingFunction}]: outOfBattleSquaddieManager is undefined`
            )
        }
    }

    private validateReadiedAction({
        actor,
        targets,
        action,
    }: ReadiedAction): ReadyActionResult {
        if (
            !this.missionManager?.inBattleSquaddieManager ||
            !this.missionManager?.squaddieActionManager ||
            !this.missionManager?.coordinateMapCollectionManager ||
            !this.missionManager?.missionState?.mapId
        ) {
            return { isValid: true }
        }

        const result = SquaddieActionValidationService.isActionValid({
            actor,
            targets,
            action,
            managers: {
                inBattleSquaddieManager:
                    this.missionManager.inBattleSquaddieManager,
                squaddieActionManager:
                    this.missionManager.squaddieActionManager,
                coordinateMapCollectionManager:
                    this.missionManager.coordinateMapCollectionManager,
            },
            map: { mapId: this.missionManager.missionState.mapId },
        })

        if (result.isValid) {
            return { isValid: true }
        }
        return { isValid: false, rejection: result.rejection }
    }

    canReadyActionBecauseOfAffiliationTurn({
        actor,
    }: ReadiedAction): ReadyActionResult {
        if (!this.missionManager?.missionState?.turn) {
            return {
                isValid: true,
            }
        }

        const currentAffiliationTurn = this.getCurrentAffiliationTurn()
        const turnAffiliation =
            MissionTurnService.getSquaddieAffiliationForAffiliationTurn(
                currentAffiliationTurn
            )
        if (turnAffiliation != undefined) {
            const actorAffiliation =
                this.missionManager.getSquaddieAffiliation(actor)
            if (actorAffiliation !== turnAffiliation) {
                return {
                    isValid: false,
                    rejection: {
                        reason: ReadyActionRejectionReason.NOT_SQUADDIE_TURN,
                    },
                }
            }

            const missionState = this.missionManager.missionState
            const controllerType =
                TurnControllerService.getControllerTypeForSquaddie({
                    battleSquaddieId: actor,
                    affiliation: actorAffiliation,
                    squaddieOverrides:
                        missionState?.overrides?.controllerType?.squaddie,
                    affiliationOverrides:
                        missionState?.overrides?.controllerType?.affiliation,
                })
            if (controllerType === TurnControllerType.AI) {
                return {
                    isValid: false,
                    rejection: {
                        reason: ReadyActionRejectionReason.AI_CONTROLLED,
                    },
                }
            }

            const activeSquaddieCheck =
                this.canReadyActionBecauseNoOtherSquaddieIsActive(actor)
            if (!activeSquaddieCheck.isValid) {
                return activeSquaddieCheck
            }
        }

        return {
            isValid: true,
        }
    }

    private canReadyActionBecauseNoOtherSquaddieIsActive(
        actor: BattleSquaddieId
    ): ReadyActionResult {
        const readiedActionCheck =
            this.canReadyActionBecauseNoUnexecutedReadiedAction(actor)
        if (!readiedActionCheck.isValid) {
            return readiedActionCheck
        }

        return this.canReadyActionBecauseSquaddieIsNotMidTurn(actor)
    }

    private canReadyActionBecauseNoUnexecutedReadiedAction(
        actor: BattleSquaddieId
    ): ReadyActionResult {
        if (!this.readiedAction) {
            return { isValid: true }
        }

        const actorKey = SquaddieIdConverterService.squaddieIdToKey(actor)
        const readiedActorKey = SquaddieIdConverterService.squaddieIdToKey(
            this.readiedAction.actor
        )
        if (readiedActorKey === actorKey) {
            return { isValid: true }
        }

        return {
            isValid: false,
            rejection: {
                reason: ReadyActionRejectionReason.ANOTHER_SQUADDIE_HAS_READIED_ACTION,
                squaddieWithReadiedAction: this.readiedAction.actor,
            },
        }
    }

    private canReadyActionBecauseSquaddieIsNotMidTurn(
        actor: BattleSquaddieId
    ): ReadyActionResult {
        const squaddieMidTurnId = this.getSquaddieMidTurn()
        if (!squaddieMidTurnId) {
            return { isValid: true }
        }

        if (BattleSquaddieIdService.isSameSquaddie(squaddieMidTurnId, actor)) {
            return { isValid: true }
        }

        return {
            isValid: false,
            rejection: {
                reason: ReadyActionRejectionReason.ANOTHER_SQUADDIE_IS_MID_TURN,
                squaddieMidTurn: squaddieMidTurnId,
            },
        }
    }
}
