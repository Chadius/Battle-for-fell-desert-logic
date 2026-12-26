import {
    type DataLoadError,
    DataObjectType,
    type TDataObjectType,
} from "../dataLoad/dataLoadError.js"
import { DataLoadService } from "../dataLoad/dataLoadService.js"
import {
    type CampaignJsonData,
    MissionDataSource,
    type MissionJsonData,
    type MissionLoadError,
    type MissionLoadResult,
    MissionLoadWarningReason,
    type MissionOverridesCampaignEntryWarning,
    type MissionStateLoadResult,
    type TMissionDataSource,
} from "./missionJsonLoad.js"
import type { MissionState } from "./missionState.js"
import { MissionStateService } from "./missionState.js"
import {
    type MissionManagerValidationInput,
    MissionManagerValidationService,
} from "./missionManagerValidationService.js"
import {
    MissionAffiliationTurn,
    type MissionTurn,
    MissionTurnService,
    type TMissionAffiliationTurn,
} from "./missionTurn.js"
import { InBattleSquaddieManager } from "../squaddie/inBattle/inBattleSquaddieManager.js"
import { InBattleSquaddieCollectionService } from "../squaddie/inBattle/inBattleSquaddieCollection.js"
import type { CoordinateMapCollectionManager } from "../coordinateMap/coordinateMapManager.js"
import { SquaddieActionManager } from "../squaddieAction/squaddieActionManager.js"
import type { OutOfBattleSquaddieManager } from "../squaddie/outOfBattle/outOfBattleSquaddieManager.js"
import { MissionObjectiveRewardType } from "./missionObjectiveReward.js"
import type { MissionObjective } from "./missionObjective.js"
import { MissionObjectiveService } from "./missionObjective.js"
import type { MissionObjectiveCriteriaContext } from "./missionObjectiveCriteria.js"
import {
    type ForecastedActionResult,
    type SquaddieActionDecisions,
    SquaddieActionResultCalculator,
} from "../squaddieAction/calculate/result/squaddieActionResultCalculator.js"
import type { RollGenerator } from "../squaddieAction/calculate/roll/rollGenerator.js"
import {
    type SquaddieChange,
    SquaddieChangeService,
} from "../squaddieAction/calculate/result/squaddieChange.js"
import { ApplySquaddieChangeService } from "../squaddieAction/apply/applySquaddieChangeService.js"
import {
    type MissionHistory,
    MissionHistoryService,
} from "./history/missionHistory.js"
import { MissionTurnHistoryEntryService } from "./history/missionTurnHistoryEntry.js"
import { SquaddieTurnRecordService } from "./history/squaddieTurnRecord.js"
import type { SquaddieTurnActionRecord } from "./history/squaddieTurnActionRecord.js"
import { SquaddieTurnActionRecordService } from "./history/squaddieTurnActionRecord.js"
import {
    type InMissionSummary,
    InMissionSummaryService,
} from "./inMissionSummary.js"
import type { SerializedCoordinateMap } from "../coordinateMap/coordinateMap.js"
import type { SquaddieAction } from "../squaddieAction/squaddieAction.js"
import {
    SquaddieAffiliation,
    type TSquaddieAffiliation,
} from "../affiliation/affiliation.js"
import { MissionResourceLoader } from "./missionResourceLoader.js"
import {
    type ActionableCoordinate,
    type MovementDestinationWithCost,
    type ReachableActionTarget,
    ReachablePreviewCalculator,
    type ReachablePreviewQueryOptions,
} from "../squaddieAction/calculate/reachablePreview/reachablePreviewCalculator.js"
import type { OffsetCoordinate } from "../coordinateMap/offsetCoordinate.js"
import { AoeTargetResolutionService } from "../squaddieAction/calculate/aoe/aoeTargetResolutionService.js"
import {
    type SquaddieCondition,
    SquaddieConditionDecaysAt,
    SquaddieConditionService,
    SquaddieConditionSource,
    type TSquaddieConditionDecaysAt,
    type TSquaddieConditionType,
} from "../proficiency/squaddieCondition.js"
import {
    type BattleSquaddieId,
    BattleSquaddieIdService,
} from "../squaddie/inBattle/battleSquaddieId.js"
import type { MissionDeployment } from "./missionDeployment.js"
import { MovieManager } from "../movie/movieManager.js"
import {
    type MissionStatistics,
    MissionStatisticsService,
} from "./missionStatistics.js"
import { SquaddieIdConverterService } from "../squaddie/idConverterService.js"
import type { TargetResult } from "../squaddieAction/calculate/result/targetResult.js"
import {
    type ChallengeModifierSetting,
    ChallengeModifierSettingService,
    ChallengeModifierType,
} from "../squaddieAction/calculate/challengeModifier/challengeModifierSetting.js"
import type { ArmyManager } from "../campaign/army/armyManager.js"
import type { CampaignSquaddie } from "../campaign/army/campaignSquaddie.js"
import type { ArmyMissionResult } from "../campaign/army/army.js"
import { CampaignSquaddieDeploymentValidationService } from "./campaignSquaddieDeploymentValidationService.js"
import { CampaignSquaddieDeploymentManager } from "./campaignSquaddieDeploymentManager.js"
import {
    type CampaignSquaddieAttributeSheetNotFound,
    CampaignSquaddieMissionBridgeService,
} from "./campaignSquaddieMissionBridgeService.js"
import { CampaignSquaddieDeploymentCoordinateCollectionService } from "./campaignSquaddieDeploymentCoordinateCollection.js"
import type { CampaignSquaddieDeploymentCoordinate } from "./campaignSquaddieDeploymentCoordinate.js"

export class MissionManager {
    missionState?: MissionState
    inBattleSquaddieManager?: InBattleSquaddieManager
    coordinateMapCollectionManager?: CoordinateMapCollectionManager
    squaddieActionManager?: SquaddieActionManager
    outOfBattleSquaddieManager?: OutOfBattleSquaddieManager
    movieManager?: MovieManager
    armyManager?: ArmyManager

    private _loader: MissionResourceLoader | undefined = undefined
    private campaignSquaddieDeploymentManager?: CampaignSquaddieDeploymentManager

    constructor({
        missionState,
        inBattleSquaddieManager,
        coordinateMapCollectionManager,
        squaddieActionManager,
        outOfBattleSquaddieManager,
        movieManager,
        armyManager,
    }: {
        missionState?: MissionState
        inBattleSquaddieManager?: InBattleSquaddieManager
        coordinateMapCollectionManager?: CoordinateMapCollectionManager
        squaddieActionManager?: SquaddieActionManager
        outOfBattleSquaddieManager?: OutOfBattleSquaddieManager
        movieManager?: MovieManager
        armyManager?: ArmyManager
    } = {}) {
        this.missionState = missionState
        this.inBattleSquaddieManager = inBattleSquaddieManager
        this.coordinateMapCollectionManager = coordinateMapCollectionManager
        this.squaddieActionManager = squaddieActionManager
        this.outOfBattleSquaddieManager = outOfBattleSquaddieManager
        this.movieManager = movieManager
        this.armyManager = armyManager
    }

    hasMissionEnded(): boolean {
        this.throwIfStateIsUndefined(this.hasMissionEnded.name)

        return this.missionState!.objectives.some(
            (objective) =>
                objective.hasGivenReward &&
                MissionObjectiveService.endsMission(objective)
        )
    }

    private hasMissionFailed(): boolean {
        return this.missionState!.objectives.some(
            (objective) =>
                objective.hasGivenReward &&
                objective.rewards.some(
                    (reward) =>
                        reward.type ===
                        MissionObjectiveRewardType.MISSION_FAILURE
                )
        )
    }

    getArmyMissionResult(): ArmyMissionResult | undefined {
        this.throwIfStateIsUndefined(this.getArmyMissionResult.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getArmyMissionResult.name
        )
        if (!this.hasMissionEnded() || this.hasMissionFailed()) return undefined

        return {
            missionId: this.missionState!.id,
            knockedOutCampaignSquaddieIds: this.knockedOutCampaignSquaddieIds(),
        }
    }

    private knockedOutCampaignSquaddieIds(): string[] {
        return (this.missionState!.deployedCampaignSquaddies ?? [])
            .filter((deployedCampaignSquaddie) =>
                this.inBattleSquaddieManager!.isSquaddieDefeated(
                    deployedCampaignSquaddie.battleSquaddieId
                )
            )
            .map(
                (deployedCampaignSquaddie) =>
                    deployedCampaignSquaddie.campaignSquaddieId
            )
    }

    getInjuredCampaignSquaddies(): CampaignSquaddie[] {
        this.throwIfArmyManagerIsUndefined(
            this.getInjuredCampaignSquaddies.name
        )
        return this.armyManager!.getInjured()
    }

    shouldCheckMissionObjectives(): boolean {
        this.throwIfStateIsUndefined(this.shouldCheckMissionObjectives.name)

        const currentPhase = this.missionState!.turn.missionAffiliationTurn
        const phasesToCheck: TMissionAffiliationTurn[] = [
            MissionAffiliationTurn.TURN_START,
            MissionAffiliationTurn.TURN_END,
            MissionAffiliationTurn.PLAYER_TURN_START,
            MissionAffiliationTurn.PLAYER_TURN_END,
            MissionAffiliationTurn.ALLY_TURN_START,
            MissionAffiliationTurn.ALLY_TURN_END,
            MissionAffiliationTurn.ENEMY_TURN_START,
            MissionAffiliationTurn.ENEMY_TURN_END,
            MissionAffiliationTurn.NONE_AFFILIATION_TURN_START,
            MissionAffiliationTurn.NONE_AFFILIATION_TURN_END,
        ]

        if (phasesToCheck.includes(currentPhase)) {
            return true
        }

        return this.lastActingSquaddieCannotAct()
    }

    calculateCompletedButNotRewardedMissionObjectives(
        context?: MissionObjectiveCriteriaContext
    ): MissionObjective[] {
        this.throwIfStateIsUndefined(
            this.calculateCompletedButNotRewardedMissionObjectives.name
        )
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.calculateCompletedButNotRewardedMissionObjectives.name
        )

        return MissionObjectiveService.getCompletedObjectivesWithoutReward(
            this.missionState!.objectives,
            this.inBattleSquaddieManager!,
            context
        )
    }

    setMissionObjectiveAsRewarded(objectiveId: string): void {
        this.throwIfStateIsUndefined(this.setMissionObjectiveAsRewarded.name)
        this.updateMissionObjective(
            objectiveId,
            MissionObjectiveService.markRewardAsGiven
        )
    }

    setMissionObjectiveRewardsAsTriggered(objectiveId: string): void {
        this.throwIfStateIsUndefined(
            this.setMissionObjectiveRewardsAsTriggered.name
        )
        this.updateMissionObjective(
            objectiveId,
            MissionObjectiveService.markRewardsAsTriggered
        )
    }

    private updateMissionObjective(
        objectiveId: string,
        updatedObjective: (objective: MissionObjective) => MissionObjective
    ): void {
        this.missionState = {
            ...this.missionState!,
            objectives: this.missionState!.objectives.map((objective) =>
                objective.id === objectiveId
                    ? updatedObjective(objective)
                    : objective
            ),
        }
    }

    useActionAndGetResults({
        actor,
        targets,
        action,
        rollGenerator,
    }: {
        actor: BattleSquaddieId
        targets: BattleSquaddieId[]
        action: {
            id: string
            decisions?: SquaddieActionDecisions
        }
        rollGenerator: RollGenerator
    }): {
        actorRoll?: [number, number]
        targetResults: Map<string, TargetResult>
    } {
        this.throwIfUnableToUseActions(this.useActionAndGetResults.name)

        const calculationResults = this.calculateActionResults({
            actor,
            targets,
            action,
            rollGenerator,
        })
        const { squaddieChangesForAllTargets, missionStatisticsChange } =
            this.applyResultsToEachTarget({
                actor,
                targets,
                targetResults: calculationResults.targetResults,
            })
        this.recordActionIfItChangedSquaddies({
            actionId: action.id,
            actor,
            squaddieChanges: squaddieChangesForAllTargets,
            missionStatisticsChange,
        })
        this.removeDefeatedSquaddiesFromMap(actor, targets)

        return calculationResults
    }

    private throwIfUnableToUseActions(functionName: string) {
        this.throwIfStateIsUndefined(functionName)
        this.throwIfInBattleSquaddieManagerIsUndefined(functionName)
        this.throwIfSquaddieActionManagerIsUndefined(functionName)
        this.throwIfCoordinateMapCollectionManagerIsUndefined(functionName)
    }

    private calculateActionResults({
        actor,
        targets,
        action,
        rollGenerator,
    }: {
        actor: BattleSquaddieId
        targets: BattleSquaddieId[]
        action: {
            id: string
            decisions?: SquaddieActionDecisions
        }
        rollGenerator: RollGenerator
    }) {
        return SquaddieActionResultCalculator.calculateActionResultsWithRolls({
            actor,
            targets,
            action,
            managers: {
                inBattleSquaddieManager: this.inBattleSquaddieManager!,
                squaddieActionManager: this.squaddieActionManager!,
                coordinateMapCollectionManager:
                    this.coordinateMapCollectionManager!,
            },
            rollGenerator,
            map: {
                mapId: this.missionState!.mapId,
            },
            challengeModifierSetting: this.effectiveChallengeModifierSetting(),
        })
    }

    private applyResultsToEachTarget({
        actor,
        targets,
        targetResults,
    }: {
        actor: BattleSquaddieId
        targets: BattleSquaddieId[]
        targetResults: Map<string, TargetResult>
    }): {
        squaddieChangesForAllTargets: SquaddieChange[]
        missionStatisticsChange: MissionStatistics
    } {
        const actorAffiliation =
            this.inBattleSquaddieManager!.getSquaddieAffiliation(actor)
        const targetsByKey = new Map(
            targets.map((target) => [
                SquaddieIdConverterService.squaddieIdToKey(target),
                target,
            ])
        )

        const squaddieChangesForAllTargets: SquaddieChange[] = []
        let missionStatisticsChange = MissionStatisticsService.new()
        for (const [targetKey, targetResult] of targetResults) {
            this.applySquaddieChanges(targetResult.squaddieChanges)
            squaddieChangesForAllTargets.push(...targetResult.squaddieChanges)
            missionStatisticsChange = MissionStatisticsService.add(
                missionStatisticsChange,
                this.recordMissionStatisticsForTarget({
                    actorAffiliation,
                    target: targetsByKey.get(targetKey)!,
                    targetResult,
                })
            )
        }

        return { squaddieChangesForAllTargets, missionStatisticsChange }
    }

    private applySquaddieChanges(squaddieChanges: SquaddieChange[]) {
        ApplySquaddieChangeService.applyChangesToSquaddies({
            inBattleSquaddieManager: this.inBattleSquaddieManager!,
            squaddieChanges: squaddieChanges,
            map: {
                mapId: this.missionState!.mapId,
                manager: this.coordinateMapCollectionManager!,
            },
        })
    }

    private recordActionIfItChangedSquaddies({
        actionId,
        actor,
        squaddieChanges,
        missionStatisticsChange,
    }: {
        actionId: string
        actor: BattleSquaddieId
        squaddieChanges: SquaddieChange[]
        missionStatisticsChange: MissionStatistics
    }) {
        if (squaddieChanges.length === 0) return

        this.recordAction({
            action: this.squaddieActionManager!.get(actionId),
            squaddieChanges,
            actor,
            missionStatisticsChange,
        })
    }

    private effectiveChallengeModifierSetting():
        | ChallengeModifierSetting
        | undefined {
        const challengeModifierSetting =
            this.missionState!.overrides?.challengeModifierSetting

        if (!this.missionState!.overrides?.debugFlags?.trainingWheels)
            return challengeModifierSetting

        return ChallengeModifierSettingService.setFlag({
            challengeModifierSetting:
                challengeModifierSetting ??
                ChallengeModifierSettingService.new(),
            type: ChallengeModifierType.TRAINING_WHEELS,
            value: true,
        })
    }

    private readonly removeDefeatedSquaddiesFromMap = (
        actor: BattleSquaddieId,
        targets: BattleSquaddieId[]
    ) => {
        const involvedSquaddies = [
            actor,
            ...targets.map((t) => ({
                inBattleSquaddieId: t.inBattleSquaddieId,
                outOfBattleSquaddieId: t.outOfBattleSquaddieId,
            })),
        ]

        for (const battleSquaddieId of involvedSquaddies) {
            if (
                this.inBattleSquaddieManager!.isSquaddieDefeated(
                    battleSquaddieId
                )
            ) {
                this.coordinateMapCollectionManager!.removeSquaddie({
                    mapId: this.missionState!.mapId,
                    battleSquaddieId,
                })
            }
        }
    }

    recordAction({
        action,
        squaddieChanges,
        actor,
        missionStatisticsChange,
    }: {
        action: SquaddieAction
        squaddieChanges: SquaddieChange[]
        actor?: BattleSquaddieId
        missionStatisticsChange?: MissionStatistics
    }): void {
        this.throwIfStateIsUndefined(this.recordAction.name)

        if (this.missionState!.history == undefined) {
            this.missionState = {
                ...this.missionState!,
                history: MissionHistoryService.new(),
            }
        }

        const currentTurn = this.missionState!.turn
        const sequenceNumber = MissionHistoryService.getTotalActionCount(
            this.missionState!.history!
        )
        const squaddieTurnActionRecord = SquaddieTurnActionRecordService.new({
            action,
            squaddieChanges,
            actor,
            sequenceNumber,
            missionStatisticsChange,
        })

        let turnEntry = MissionHistoryService.getTurn({
            history: this.missionState!.history!,
            turnNumber: currentTurn.turnCount,
        })

        turnEntry ??= MissionTurnHistoryEntryService.new({
            turnNumber: currentTurn.turnCount,
            missionAffiliationTurn: currentTurn.missionAffiliationTurn,
            squaddieTurnRecords: [],
        })

        for (const battleSquaddieId of SquaddieChangeService.battleSquaddieIds(
            squaddieChanges
        )) {
            let squaddieTurnRecord =
                MissionTurnHistoryEntryService.getSquaddieTurnRecord({
                    turnHistoryEntry: turnEntry,
                    battleSquaddieId,
                })

            squaddieTurnRecord ??= SquaddieTurnRecordService.new({
                actingBattleSquaddieId: battleSquaddieId,
                actions: [],
            })

            squaddieTurnRecord = SquaddieTurnRecordService.addAction({
                squaddieTurnRecord: squaddieTurnRecord,
                action: squaddieTurnActionRecord,
            })

            turnEntry =
                MissionTurnHistoryEntryService.addOrUpdateSquaddieTurnRecord({
                    turnHistory: turnEntry,
                    squaddieTurnRecord: squaddieTurnRecord,
                })
        }

        const updatedHistory = MissionHistoryService.addOrUpdateTurn({
            history: this.missionState!.history!,
            turnEntry,
        })

        this.missionState = {
            ...this.missionState!,
            history: updatedHistory,
        }
    }

    private recordMissionStatisticsForTarget({
        actorAffiliation,
        target,
        targetResult,
    }: {
        actorAffiliation: TSquaddieAffiliation
        target: BattleSquaddieId
        targetResult: TargetResult
    }): MissionStatistics {
        const targetAffiliation =
            this.inBattleSquaddieManager!.getSquaddieAffiliation(target)
        const { damageNet, damageAbsorbed, healingNet } =
            MissionManager.damageAndHealingTotals(targetResult.squaddieChanges)

        const missionStatisticsChange =
            MissionStatisticsService.recordActionResult({
                missionStatistics: MissionStatisticsService.new(),
                actorAffiliation,
                targetAffiliation,
                damageNet,
                damageAbsorbed,
                healingNet,
                degreeOfSuccess: targetResult.degreeOfSuccess,
            })

        this.missionState = {
            ...this.missionState!,
            missionStatistics: MissionStatisticsService.add(
                this.missionState!.missionStatistics ??
                    MissionStatisticsService.new(),
                missionStatisticsChange
            ),
        }
        return missionStatisticsChange
    }

    private static damageAndHealingTotals(squaddieChanges: SquaddieChange[]): {
        damageNet: number
        damageAbsorbed: number
        healingNet: number
    } {
        return squaddieChanges.reduce(
            (totals, squaddieChange) => ({
                damageNet: totals.damageNet + (squaddieChange.damage?.net ?? 0),
                damageAbsorbed:
                    totals.damageAbsorbed +
                    (squaddieChange.damage?.absorbed ?? 0),
                healingNet:
                    totals.healingNet + (squaddieChange.healing?.net ?? 0),
            }),
            { damageNet: 0, damageAbsorbed: 0, healingNet: 0 }
        )
    }

    getTotalActionCount(): number {
        this.throwIfStateIsUndefined(this.getTotalActionCount.name)

        if (this.missionState!.history == undefined) return 0

        return MissionHistoryService.getTotalActionCount(
            this.missionState!.history
        )
    }

    getActionCountInTurn(turnNumber: number): number | undefined {
        this.throwIfStateIsUndefined(this.getActionCountInTurn.name)

        if (this.missionState!.history == undefined) return undefined

        return MissionHistoryService.getActionCountInTurn({
            history: this.missionState!.history,
            turnNumber,
        })
    }

    getLastSquaddieTurnActionRecord(): SquaddieTurnActionRecord | undefined {
        this.throwIfStateIsUndefined(this.getLastSquaddieTurnActionRecord.name)

        const { lastAction } = this.getLastAction()
        return lastAction
    }

    undoLastAction({
        reversingSquaddieChanges,
    }: {
        reversingSquaddieChanges: SquaddieChange[]
    }): {
        removedAction: SquaddieTurnActionRecord | undefined
    } {
        this.throwIfStateIsUndefined(this.undoLastAction.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(this.undoLastAction.name)
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.undoLastAction.name
        )

        const { currentTurn, lastAction } = this.getLastAction()

        if (lastAction == undefined || currentTurn == undefined) {
            return { removedAction: undefined }
        }

        ApplySquaddieChangeService.applyChangesToSquaddies({
            inBattleSquaddieManager: this.inBattleSquaddieManager!,
            squaddieChanges: reversingSquaddieChanges,
            map: {
                mapId: this.missionState!.mapId,
                manager: this.coordinateMapCollectionManager!,
            },
        })

        const { missionTurnHistoryEntry: updatedTurn } =
            MissionTurnHistoryEntryService.removeLastAction(currentTurn)

        let updatedHistory: MissionHistory
        if (updatedTurn == undefined) {
            updatedHistory = {
                turns: this.missionState!.history!.turns.filter(
                    (t) => t.turnNumber !== currentTurn.turnNumber
                ),
            }
        } else {
            updatedHistory = MissionHistoryService.addOrUpdateTurn({
                history: this.missionState!.history!,
                turnEntry: updatedTurn,
            })
        }

        this.missionState = {
            ...this.missionState!,
            history: updatedHistory,
            missionStatistics: this.missionStatisticsWithoutAction(lastAction),
        }

        return { removedAction: lastAction }
    }

    private missionStatisticsWithoutAction(
        removedAction: SquaddieTurnActionRecord
    ): MissionStatistics | undefined {
        const missionStatistics = this.missionState!.missionStatistics
        if (
            missionStatistics == undefined ||
            removedAction.missionStatisticsChange == undefined
        ) {
            return missionStatistics
        }

        return MissionStatisticsService.subtract(
            missionStatistics,
            removedAction.missionStatisticsChange
        )
    }

    createInMissionSummary(): InMissionSummary {
        this.throwIfStateIsUndefined(this.createInMissionSummary.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.createInMissionSummary.name
        )

        return InMissionSummaryService.createFromMission({
            mapId: this.missionState!.mapId,
            missionObjectives: this.missionState!.objectives,
            inBattleSquaddieManager: this.inBattleSquaddieManager!,
            revealHiddenObjectives:
                this.missionState!.overrides?.debugFlags
                    ?.revealHiddenMissionObjectives,
        })
    }

    loadInMissionSummary(InMissionSummary: InMissionSummary): void {
        this.throwIfStateIsUndefined(this.loadInMissionSummary.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.loadInMissionSummary.name
        )

        const updatedObjectives = InMissionSummaryService.applyToMission({
            InMissionSummary,
            missionObjectives: this.missionState!.objectives,
            inBattleSquaddieManager: this.inBattleSquaddieManager!,
        })

        this.missionState = {
            ...this.missionState!,
            objectives: updatedObjectives,
        }
    }

    previewActionResults({
        actor,
        targets,
        action,
    }: {
        actor: BattleSquaddieId
        targets: BattleSquaddieId[]
        action: {
            id: string
            decisions?: SquaddieActionDecisions
        }
    }): ForecastedActionResult[] {
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.previewActionResults.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.previewActionResults.name
        )

        return SquaddieActionResultCalculator.calculateForecastedResults({
            actor,
            targets,
            action: {
                id: action.id,
                manager: this.squaddieActionManager!,
                decisions: action.decisions,
            },
            inBattleSquaddieManager: this.inBattleSquaddieManager!,
            map: this.missionState?.mapId
                ? {
                      mapId: this.missionState.mapId,
                      manager: this.coordinateMapCollectionManager!,
                  }
                : undefined,
        })
    }

    resolveAoeTargets({
        actor,
        action,
        targetCoordinate,
    }: {
        actor: BattleSquaddieId
        action: { id: string }
        targetCoordinate: OffsetCoordinate
    }): BattleSquaddieId[] {
        this.throwIfStateIsUndefined(this.resolveAoeTargets.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.resolveAoeTargets.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.resolveAoeTargets.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.resolveAoeTargets.name
        )

        const fullAction = this.squaddieActionManager!.get(action.id)
        return AoeTargetResolutionService.resolveAoeTargets({
            squaddieAction: fullAction,
            actor,
            targetCoordinate,
            mapId: this.missionState!.mapId,
            managers: {
                coordinateMapCollectionManager:
                    this.coordinateMapCollectionManager!,
                inBattleSquaddieManager: this.inBattleSquaddieManager!,
            },
        })
    }

    getMovementOptionsWithCosts(
        actor: BattleSquaddieId,
        options?: ReachablePreviewQueryOptions
    ): MovementDestinationWithCost[] {
        this.throwIfStateIsUndefined(this.getMovementOptionsWithCosts.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getMovementOptionsWithCosts.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.getMovementOptionsWithCosts.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getMovementOptionsWithCosts.name
        )

        return ReachablePreviewCalculator.movementDestinationsWithCosts(
            this.reachablePreviewCalculatorInput(actor, options)
        )
    }

    getActionableCoordinates(
        actor: BattleSquaddieId,
        options?: ReachablePreviewQueryOptions
    ): ActionableCoordinate[] {
        this.throwIfStateIsUndefined(this.getActionableCoordinates.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getActionableCoordinates.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.getActionableCoordinates.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getActionableCoordinates.name
        )

        return ReachablePreviewCalculator.actionableCoordinates(
            this.reachablePreviewCalculatorInput(actor, options)
        )
    }

    private reachablePreviewCalculatorInput(
        actor: BattleSquaddieId,
        options?: ReachablePreviewQueryOptions
    ) {
        return {
            actor,
            managers: {
                inBattleSquaddieManager: this.inBattleSquaddieManager!,
                squaddieActionManager: this.squaddieActionManager!,
                coordinateMapCollectionManager:
                    this.coordinateMapCollectionManager!,
            },
            mapId: this.missionState!.mapId,
            options,
        }
    }

    getTargetDestinationsForAction(
        actor: BattleSquaddieId,
        actionId: string,
        options?: ReachablePreviewQueryOptions
    ): MovementDestinationWithCost[] {
        this.throwIfStateIsUndefined(this.getTargetDestinationsForAction.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getTargetDestinationsForAction.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.getTargetDestinationsForAction.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getTargetDestinationsForAction.name
        )

        return ReachablePreviewCalculator.movementActionDestinations({
            ...this.reachablePreviewCalculatorInput(actor, options),
            actionId,
        })
    }

    getReachableActionTargets(
        actor: BattleSquaddieId,
        options?: ReachablePreviewQueryOptions
    ): ReachableActionTarget[] {
        this.throwIfStateIsUndefined(this.getReachableActionTargets.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getReachableActionTargets.name
        )
        this.throwIfSquaddieActionManagerIsUndefined(
            this.getReachableActionTargets.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.getReachableActionTargets.name
        )

        return ReachablePreviewCalculator.reachableActionTargets(
            this.reachablePreviewCalculatorInput(actor, options)
        )
    }

    serializeCoordinateMap(mapId: string): SerializedCoordinateMap {
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.serializeCoordinateMap.name
        )
        return this.coordinateMapCollectionManager!.serializeMap(mapId)
    }

    getSquaddieAffiliation(
        battleSquaddieId: BattleSquaddieId
    ): TSquaddieAffiliation {
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getSquaddieAffiliation.name
        )
        return this.inBattleSquaddieManager!.getSquaddieAffiliation(
            battleSquaddieId
        )
    }

    getSquaddieMidTurnForAffiliation(
        affiliation: TSquaddieAffiliation
    ): BattleSquaddieId | undefined {
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.getSquaddieMidTurnForAffiliation.name
        )

        const inBattleSquaddieManager = this.inBattleSquaddieManager!

        return inBattleSquaddieManager
            .getAllSquaddiesOfAffiliation(affiliation)
            .find(
                (battleSquaddieId) =>
                    inBattleSquaddieManager.canSquaddieAct({
                        battleSquaddieId,
                    }) && this.hasSquaddieActedThisTurn(battleSquaddieId)
            )
    }

    hasSquaddieActedThisTurn(battleSquaddieId: BattleSquaddieId): boolean {
        this.throwIfStateIsUndefined(this.hasSquaddieActedThisTurn.name)
        if (this.missionState!.history == undefined) {
            return false
        }

        const currentTurn = MissionHistoryService.getTurn({
            history: this.missionState!.history,
            turnNumber: this.missionState!.turn.turnCount,
        })
        if (currentTurn == undefined) {
            return false
        }

        const squaddieTurnRecord =
            MissionTurnHistoryEntryService.getSquaddieTurnRecord({
                turnHistoryEntry: currentTurn,
                battleSquaddieId,
            })
        if (squaddieTurnRecord == undefined) {
            return false
        }

        return squaddieTurnRecord.actions.some(
            (squaddieTurnActionRecord) =>
                squaddieTurnActionRecord.actor != undefined &&
                BattleSquaddieIdService.isSameSquaddie(
                    squaddieTurnActionRecord.actor,
                    battleSquaddieId
                )
        )
    }

    calculateNextPhase(): MissionTurn {
        this.throwIfStateIsUndefined(this.calculateNextPhase.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.calculateNextPhase.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.calculateNextPhase.name
        )

        const coordinateMap = this.coordinateMapCollectionManager!.getMapById(
            this.missionState!.mapId
        )

        return MissionTurnService.calculateNextPhase({
            missionTurn: this.missionState!.turn,
            inBattleSquaddieManager: this.inBattleSquaddieManager!,
            coordinateMap,
        })
    }

    transitionToNextPhase(): SquaddieChange[] {
        this.throwIfStateIsUndefined(this.transitionToNextPhase.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.transitionToNextPhase.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.transitionToNextPhase.name
        )

        const currentPhase = this.missionState!.turn.missionAffiliationTurn

        this.resetActionPointsForNextAffiliationsIfNeeded(currentPhase)
        const decayResults =
            this.decayConditionsForAffiliationIfNeeded(currentPhase)

        const nextTurn = this.calculateNextPhase()

        this.missionState = {
            ...this.missionState!,
            turn: nextTurn,
        }

        return decayResults
    }

    private decayConditionsForAffiliationIfNeeded(
        currentPhase: TMissionAffiliationTurn
    ): SquaddieChange[] {
        const turnEndPhases = new Set<TMissionAffiliationTurn>([
            MissionAffiliationTurn.PLAYER_TURN_END,
            MissionAffiliationTurn.ALLY_TURN_END,
            MissionAffiliationTurn.ENEMY_TURN_END,
            MissionAffiliationTurn.NONE_AFFILIATION_TURN_END,
        ])
        const turnStartPhases = new Set<TMissionAffiliationTurn>([
            MissionAffiliationTurn.PLAYER_TURN_START,
            MissionAffiliationTurn.ALLY_TURN_START,
            MissionAffiliationTurn.ENEMY_TURN_START,
            MissionAffiliationTurn.NONE_AFFILIATION_TURN_START,
        ])

        let decaysAt: TSquaddieConditionDecaysAt | undefined
        if (turnEndPhases.has(currentPhase)) {
            decaysAt = SquaddieConditionDecaysAt.TURN_END
        } else if (turnStartPhases.has(currentPhase)) {
            decaysAt = SquaddieConditionDecaysAt.TURN_START
        } else {
            return []
        }

        const affiliation =
            MissionTurnService.getSquaddieAffiliationForAffiliationTurn(
                currentPhase
            )
        if (affiliation == undefined) return []

        const squaddieChanges: SquaddieChange[] = []
        const battleSquaddieIds =
            this.inBattleSquaddieManager!.getAllSquaddiesOfAffiliation(
                affiliation
            )

        for (const battleSquaddieId of battleSquaddieIds) {
            if (turnEndPhases.has(currentPhase)) {
                this.inBattleSquaddieManager!.decrementActionCooldowns(
                    battleSquaddieId
                )
            }

            const dispelledConditions =
                this.inBattleSquaddieManager!.reduceConditionDurationsByOneRound(
                    { battleSquaddieId, decaysAt }
                )
            if (dispelledConditions.length == 0) continue

            const dispelledConditionsMap: Map<
                TSquaddieConditionType,
                Omit<SquaddieCondition, "type">[]
            > = new Map(
                dispelledConditions.map((c) => [
                    c,
                    [
                        SquaddieConditionService.new({
                            type: c,
                            duration: {
                                duration: 0,
                                decaysAt: SquaddieConditionDecaysAt.TURN_END,
                            },
                            source: SquaddieConditionSource.PHYSICAL,
                            amount: { amount: 0 },
                        }),
                    ],
                ])
            )

            squaddieChanges.push({
                battleSquaddieId,
                dispel: {
                    dispelledConditions: dispelledConditionsMap,
                    conditionTypes: {
                        all: false,
                        types: dispelledConditions,
                    },
                    amount: undefined,
                },
            })
        }

        return squaddieChanges
    }

    private resetActionPointsForNextAffiliationsIfNeeded(
        currentPhase: TMissionAffiliationTurn
    ): void {
        const affiliationsToReset =
            MissionTurnService.getAffiliationsToResetForPhase(currentPhase)

        for (const affiliation of affiliationsToReset) {
            MissionTurnService.resetActionResourcesForSquaddieAffiliation({
                inBattleSquaddieManager: this.inBattleSquaddieManager!,
                squaddieAffiliation: affiliation,
            })
        }
    }

    deployRequiredSquaddies(): void {
        this.throwIfStateIsUndefined(this.deployRequiredSquaddies.name)
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.deployRequiredSquaddies.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.deployRequiredSquaddies.name
        )

        const pendingDeployments = MissionStateService.getPendingDeployments(
            this.missionState!
        )
        const claimedCountByOutOfBattleSquaddieId = new Map<string, number>()
        for (const deployment of pendingDeployments) {
            const claimedCount =
                claimedCountByOutOfBattleSquaddieId.get(
                    deployment.outOfBattleSquaddieId
                ) ?? 0

            const placements = this.placementsForDeployment(
                deployment,
                claimedCount
            )
            for (const placement of placements) {
                this.coordinateMapCollectionManager!.addSquaddie({
                    mapId: this.missionState!.mapId,
                    battleSquaddieId: placement.battleSquaddieId,
                    coordinate: placement.coordinate,
                })
            }

            claimedCountByOutOfBattleSquaddieId.set(
                deployment.outOfBattleSquaddieId,
                claimedCount + deployment.coordinates.length
            )
            this.missionState = MissionStateService.markDeploymentComplete(
                this.missionState!,
                deployment.id
            )
        }
    }

    private placementsForDeployment(
        deployment: MissionDeployment,
        claimedCount: number
    ): { battleSquaddieId: BattleSquaddieId; coordinate: OffsetCoordinate }[] {
        const battleSquaddieIds =
            this.inBattleSquaddieManager!.getBattleSquaddieIdsByOutOfBattleSquaddieId(
                deployment.outOfBattleSquaddieId
            )

        if (
            battleSquaddieIds.length <
            claimedCount + deployment.coordinates.length
        )
            throw new Error(
                `[MissionManager.${this.placementsForDeployment.name}]: no inBattleSquaddie found for outOfBattleSquaddieId "${deployment.outOfBattleSquaddieId}"`
            )

        return deployment.coordinates.map((coordinate, index) => ({
            battleSquaddieId: battleSquaddieIds[claimedCount + index],
            coordinate,
        }))
    }

    hasPendingCampaignSquaddieDeploymentCoordinates(): boolean {
        this.throwIfStateIsUndefined(
            this.hasPendingCampaignSquaddieDeploymentCoordinates.name
        )

        const coordinateCollection =
            this.missionState!.campaignSquaddieDeploymentCoordinates
        if (coordinateCollection == undefined) return false

        return (
            CampaignSquaddieDeploymentCoordinateCollectionService.getAll(
                coordinateCollection
            ).length > 0
        )
    }

    canCampaignSquaddieDeploymentBegin(): boolean {
        this.throwIfArmyManagerIsUndefined(
            this.canCampaignSquaddieDeploymentBegin.name
        )
        return CampaignSquaddieDeploymentValidationService.canAnyPlayerSquaddieDeploy(
            {
                campaignSquaddies: this.armyManager!.getAll(),
                inMissionPlayerSquaddieCount:
                    this.countInBattlePlayerSquaddies(),
            }
        )
    }

    calculateCampaignSquaddieAttributeSheetsNotFound(): CampaignSquaddieAttributeSheetNotFound[] {
        this.throwIfArmyManagerIsUndefined(
            this.calculateCampaignSquaddieAttributeSheetsNotFound.name
        )
        this.throwIfOutOfBattleSquaddieManagerIsUndefined(
            this.calculateCampaignSquaddieAttributeSheetsNotFound.name
        )
        return CampaignSquaddieMissionBridgeService.calculateAttributeSheetsNotFound(
            {
                armyManager: this.armyManager!,
                outOfBattleSquaddieManager: this.outOfBattleSquaddieManager!,
            }
        )
    }

    hasCampaignSquaddie(campaignSquaddieId: string): boolean {
        this.throwIfArmyManagerIsUndefined(this.hasCampaignSquaddie.name)
        return this.armyManager!.has(campaignSquaddieId)
    }

    hasCampaignSquaddieDeploymentCoordinate(coordinateId: string): boolean {
        this.throwIfCampaignSquaddieDeploymentManagerIsUndefined(
            this.hasCampaignSquaddieDeploymentCoordinate.name
        )
        return this.campaignSquaddieDeploymentManager!.hasCoordinate(
            coordinateId
        )
    }

    private countInBattlePlayerSquaddies(): number {
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.countInBattlePlayerSquaddies.name
        )
        return this.inBattleSquaddieManager!.getAllSquaddiesOfAffiliation(
            SquaddieAffiliation.PLAYER
        ).length
    }

    beginCampaignSquaddieDeployment(): void {
        this.throwIfStateIsUndefined(this.beginCampaignSquaddieDeployment.name)
        this.throwIfArmyManagerIsUndefined(
            this.beginCampaignSquaddieDeployment.name
        )

        this.campaignSquaddieDeploymentManager =
            new CampaignSquaddieDeploymentManager({
                armyManager: this.armyManager!,
                coordinateCollection:
                    this.missionState!.campaignSquaddieDeploymentCoordinates!,
            })
        this.campaignSquaddieDeploymentManager.defaultAssign()
    }

    isCampaignSquaddieDeploymentInProgress(): boolean {
        return this.campaignSquaddieDeploymentManager != undefined
    }

    getCampaignDeploymentStatus(): {
        openCoordinates: CampaignSquaddieDeploymentCoordinate[]
        deployedCoordinates: CampaignSquaddieDeploymentCoordinate[]
        unplacedEligibleCampaignSquaddies: CampaignSquaddie[]
        assignments: Record<string, CampaignSquaddie>
    } {
        this.throwIfCampaignSquaddieDeploymentManagerIsUndefined(
            this.getCampaignDeploymentStatus.name
        )

        const deploymentManager = this.campaignSquaddieDeploymentManager!
        const deployedCoordinates = deploymentManager.getDeployedCoordinates()

        const assignments: Record<string, CampaignSquaddie> = {}
        for (const coordinate of deployedCoordinates) {
            assignments[coordinate.id] =
                deploymentManager.getAssignedCampaignSquaddie(coordinate.id)!
        }

        return {
            openCoordinates: deploymentManager.getOpenCoordinates(),
            deployedCoordinates,
            unplacedEligibleCampaignSquaddies:
                deploymentManager.getUnplacedEligibleCampaignSquaddies(),
            assignments,
        }
    }

    deployCampaignSquaddie({
        coordinateId,
        campaignSquaddieId,
    }: {
        coordinateId: string
        campaignSquaddieId: string
    }): void {
        this.throwIfCampaignSquaddieDeploymentManagerIsUndefined(
            this.deployCampaignSquaddie.name
        )
        this.campaignSquaddieDeploymentManager!.assign({
            coordinateId,
            campaignSquaddieId,
        })
    }

    undeployCampaignSquaddie(coordinateId: string): void {
        this.throwIfCampaignSquaddieDeploymentManagerIsUndefined(
            this.undeployCampaignSquaddie.name
        )
        this.campaignSquaddieDeploymentManager!.unassign(coordinateId)
    }

    swapCampaignSquaddieDeployment({
        coordinateIdA,
        coordinateIdB,
    }: {
        coordinateIdA: string
        coordinateIdB: string
    }): void {
        this.throwIfCampaignSquaddieDeploymentManagerIsUndefined(
            this.swapCampaignSquaddieDeployment.name
        )
        this.campaignSquaddieDeploymentManager!.swap({
            coordinateIdA,
            coordinateIdB,
        })
    }

    finalizeCampaignSquaddieDeploymentAndStartMission(): void {
        this.throwIfCampaignSquaddieDeploymentManagerIsUndefined(
            this.finalizeCampaignSquaddieDeploymentAndStartMission.name
        )
        this.throwIfArmyManagerIsUndefined(
            this.finalizeCampaignSquaddieDeploymentAndStartMission.name
        )
        this.throwIfOutOfBattleSquaddieManagerIsUndefined(
            this.finalizeCampaignSquaddieDeploymentAndStartMission.name
        )
        this.throwIfInBattleSquaddieManagerIsUndefined(
            this.finalizeCampaignSquaddieDeploymentAndStartMission.name
        )
        this.throwIfCoordinateMapCollectionManagerIsUndefined(
            this.finalizeCampaignSquaddieDeploymentAndStartMission.name
        )

        this.throwIfNoPlayerSquaddieIsDeployed(
            this.finalizeCampaignSquaddieDeploymentAndStartMission.name
        )

        const deployedCampaignSquaddies =
            CampaignSquaddieMissionBridgeService.deployAssignedCampaignSquaddies(
                {
                    armyManager: this.armyManager!,
                    coordinateCollection:
                        this.missionState!
                            .campaignSquaddieDeploymentCoordinates!,
                    deploymentManager: this.campaignSquaddieDeploymentManager!,
                    outOfBattleSquaddieManager:
                        this.outOfBattleSquaddieManager!,
                    inBattleSquaddieManager: this.inBattleSquaddieManager!,
                    coordinateMapCollectionManager:
                        this.coordinateMapCollectionManager!,
                    mapId: this.missionState!.mapId,
                }
            )
        this.missionState = MissionStateService.recordDeployedCampaignSquaddies(
            this.missionState!,
            deployedCampaignSquaddies
        )

        this.deployRequiredSquaddies()
        this.campaignSquaddieDeploymentManager = undefined
    }

    private throwIfNoPlayerSquaddieIsDeployed(callName: string): void {
        const { isValid, errors } =
            CampaignSquaddieDeploymentValidationService.validateAnyPlayerSquaddieIsDeployed(
                {
                    deployedCampaignSquaddieCount:
                        this.campaignSquaddieDeploymentManager!.getDeployedCoordinates()
                            .length,
                    inMissionPlayerSquaddieCount:
                        this.countInBattlePlayerSquaddies(),
                }
            )
        if (!isValid)
            throw new Error(
                `[MissionManager.${callName}]: ${errors.join("; ")}`
            )
    }

    loadMissionStateFromJson(data: unknown): DataLoadError[] {
        this.initializeLoaderIfNeeded()
        return this._loader!.loadMissionStateFromJson(data)
    }

    addSquaddiesFromJson(data: unknown): DataLoadError[] {
        this.initializeLoaderIfNeeded()
        return this._loader!.addSquaddiesFromJson(data)
    }

    addAttributeSheetsFromJson(data: unknown): DataLoadError[] {
        this.initializeLoaderIfNeeded()
        return this._loader!.addAttributeSheetsFromJson(data)
    }

    addItemsFromJson(data: unknown): DataLoadError[] {
        this.initializeLoaderIfNeeded()
        return this._loader!.addItemsFromJson(data)
    }

    addMapsFromJson(data: unknown): DataLoadError[] {
        this.initializeLoaderIfNeeded()
        return this._loader!.addMapsFromJson(data)
    }

    addActionsFromJson(data: unknown): DataLoadError[] {
        this.initializeLoaderIfNeeded()
        return this._loader!.addActionsFromJson(data)
    }

    reloadMissionStateFromJson(data: unknown): MissionStateLoadResult {
        const loadErrors = this.loadMissionStateFromJson(data)
        if (loadErrors.length > 0) {
            this._loader = undefined
            return { isValid: false, loadErrors }
        }

        const validation = this.validate()
        if (!validation.isValid) {
            return { isValid: false, validationErrors: validation.errors }
        }
        return { isValid: true }
    }

    loadMissionFromJson(data: MissionJsonData): MissionLoadResult {
        const loadErrors = [
            ...this.loadCampaignDataFromJson(data.campaignData),
            ...this.loadMissionDataFromJson(data),
        ]
        if (loadErrors.length > 0) {
            this._loader = undefined
            return { isValid: false, loadErrors }
        }

        const warnings = calculateMissionOverridesCampaignEntryWarnings(data)
        const validation = this.validate()
        if (!validation.isValid) {
            return {
                isValid: false,
                validationErrors: validation.errors,
                warnings,
            }
        }
        return { isValid: true, warnings }
    }

    private loadCampaignDataFromJson(
        campaignData: CampaignJsonData | undefined
    ): MissionLoadError[] {
        if (campaignData === undefined) return []
        return withDataSource(
            MissionDataSource.CAMPAIGN,
            this.loadSharedSectionsFromJson(campaignData)
        )
    }

    private loadMissionDataFromJson(data: MissionJsonData): MissionLoadError[] {
        return withDataSource(MissionDataSource.MISSION, [
            ...this.loadSharedSectionsFromJson(data),
            ...loadOptionalSection(data.maps, (section) =>
                this.addMapsFromJson(section)
            ),
            ...this.loadMissionStateFromJson(data.missionState),
        ])
    }

    private loadSharedSectionsFromJson(
        sections: CampaignJsonData
    ): DataLoadError[] {
        return [
            ...loadOptionalSection(sections.squaddies, (section) =>
                this.addSquaddiesFromJson(section)
            ),
            ...loadOptionalSection(sections.attributeSheets, (section) =>
                this.addAttributeSheetsFromJson(section)
            ),
            ...loadOptionalSection(sections.items, (section) =>
                this.addItemsFromJson(section)
            ),
            ...loadOptionalSection(sections.actions, (section) =>
                this.addActionsFromJson(section)
            ),
        ]
    }

    validate(): { isValid: boolean; errors: string[] } {
        if (this._loader == undefined) {
            return MissionManagerValidationService.validate(this)
        }

        const pendingDeploymentSquaddieErrors =
            this.validateLoaderPendingDeploymentSquaddiesExist()
        if (pendingDeploymentSquaddieErrors.length > 0) {
            this._loader = undefined
            return { isValid: false, errors: pendingDeploymentSquaddieErrors }
        }

        const inBattleSquaddieManager =
            this.inBattleSquaddieManager ??
            this.createInBattleSquaddiesFromLoader()

        const candidate: MissionManagerValidationInput = {
            missionState: this._loader.missionState ?? this.missionState,
            inBattleSquaddieManager,
            coordinateMapCollectionManager:
                this._loader.coordinateMapCollectionManager ??
                this.coordinateMapCollectionManager,
            squaddieActionManager:
                this._loader.squaddieActionManager ??
                this.squaddieActionManager,
            armyManager: this.armyManager,
        }

        const result = MissionManagerValidationService.validate(candidate)

        if (result.isValid) {
            this.missionState = candidate.missionState
            this.inBattleSquaddieManager = candidate.inBattleSquaddieManager
            this.coordinateMapCollectionManager =
                candidate.coordinateMapCollectionManager
            this.squaddieActionManager = candidate.squaddieActionManager
            this.outOfBattleSquaddieManager =
                this._loader.outOfBattleSquaddieManager ??
                this.outOfBattleSquaddieManager
        }

        this._loader = undefined
        return result
    }

    private validateLoaderPendingDeploymentSquaddiesExist(): string[] {
        if (
            this._loader?.outOfBattleSquaddieManager == undefined ||
            this._loader?.missionState == undefined
        ) {
            return []
        }
        return MissionManagerValidationService.validatePendingDeploymentSquaddiesExist(
            {
                missionState: this._loader.missionState,
                outOfBattleSquaddieManager:
                    this._loader.outOfBattleSquaddieManager,
            }
        )
    }

    private createInBattleSquaddiesFromLoader():
        | InBattleSquaddieManager
        | undefined {
        if (
            this._loader?.outOfBattleSquaddieManager == undefined ||
            this._loader?.missionState == undefined
        ) {
            return undefined
        }

        const manager = new InBattleSquaddieManager(
            InBattleSquaddieCollectionService.new(),
            this._loader.outOfBattleSquaddieManager
        )

        const pending = MissionStateService.getPendingDeployments(
            this._loader.missionState
        )
        for (const deployment of pending) {
            for (const _coordinate of deployment.coordinates) {
                manager.createNewSquaddie({
                    outOfBattleSquaddieId: deployment.outOfBattleSquaddieId,
                })
            }
        }

        return manager
    }

    private initializeLoaderIfNeeded(): void {
        this._loader ??= new MissionResourceLoader()
    }

    private throwIfStateIsUndefined(callName: string) {
        if (this.missionState == undefined)
            throw new Error(
                `[MissionManager.${callName}]: state must be defined`
            )
    }

    private throwIfInBattleSquaddieManagerIsUndefined(callName: string) {
        if (this.inBattleSquaddieManager == undefined)
            throw new Error(
                `[MissionManager.${callName}]: inBattleSquaddieManager must be defined`
            )
    }

    private throwIfCoordinateMapCollectionManagerIsUndefined(callName: string) {
        if (this.coordinateMapCollectionManager == undefined)
            throw new Error(
                `[MissionManager.${callName}]: coordinateMapCollectionManager must be defined`
            )
    }

    private throwIfSquaddieActionManagerIsUndefined(callName: string) {
        if (this.squaddieActionManager == undefined)
            throw new Error(
                `[MissionManager.${callName}]: squaddieActionManager must be defined`
            )
    }

    private throwIfOutOfBattleSquaddieManagerIsUndefined(callName: string) {
        if (this.outOfBattleSquaddieManager == undefined)
            throw new Error(
                `[MissionManager.${callName}]: outOfBattleSquaddieManager must be defined`
            )
    }

    private throwIfArmyManagerIsUndefined(callName: string) {
        if (this.armyManager == undefined)
            throw new Error(
                `[MissionManager.${callName}]: armyManager must be defined`
            )
    }

    private throwIfCampaignSquaddieDeploymentManagerIsUndefined(
        callName: string
    ) {
        if (this.campaignSquaddieDeploymentManager == undefined)
            throw new Error(
                `[MissionManager.${callName}]: campaignSquaddieDeploymentManager must be defined`
            )
    }

    private lastActingSquaddieCannotAct(): boolean {
        if (this.inBattleSquaddieManager == undefined) {
            return false
        }

        const lastActingSquaddie = this.getLastActingSquaddieId()
        if (lastActingSquaddie == undefined) {
            return false
        }

        return !this.inBattleSquaddieManager.canSquaddieAct({
            battleSquaddieId: lastActingSquaddie,
        })
    }

    private getLastActingSquaddieId(): BattleSquaddieId | undefined {
        if (this.missionState?.history == undefined) {
            return undefined
        }

        const currentTurn = MissionHistoryService.getTurn({
            history: this.missionState.history,
            turnNumber: this.missionState.turn.turnCount,
        })

        if (currentTurn == undefined) {
            return undefined
        }

        for (let i = currentTurn.squaddieTurnRecords.length - 1; i >= 0; i--) {
            const squaddieRecord = currentTurn.squaddieTurnRecords[i]
            if (squaddieRecord.actions.length > 0) {
                return SquaddieTurnRecordService.getActingBattleSquaddieId(
                    squaddieRecord
                )
            }
        }

        return undefined
    }
    private getLastAction() {
        if (this.missionState!.history == undefined) {
            return { lastAction: undefined }
        }

        const currentTurn = MissionHistoryService.getTurn({
            history: this.missionState!.history,
            turnNumber: this.missionState!.turn.turnCount,
        })

        if (currentTurn == undefined) {
            return { lastAction: undefined }
        }

        const lastAction =
            MissionTurnHistoryEntryService.getLastAction(currentTurn)

        if (lastAction == undefined) {
            return { lastAction: undefined }
        }

        return { lastAction, currentTurn }
    }
}

const loadOptionalSection = (
    section: unknown,
    addFromJson: (section: unknown) => DataLoadError[]
): DataLoadError[] => (section === undefined ? [] : addFromJson(section))

const withDataSource = (
    dataSource: TMissionDataSource,
    errors: DataLoadError[]
): MissionLoadError[] => errors.map((error) => ({ ...error, dataSource }))

const calculateMissionOverridesCampaignEntryWarnings = (
    data: MissionJsonData
): MissionOverridesCampaignEntryWarning[] => {
    const sharedSections: {
        dataObjectType: TDataObjectType
        campaignSection: unknown
        missionSection: unknown
    }[] = [
        {
            dataObjectType: DataObjectType.OUT_OF_BATTLE_SQUADDIE,
            campaignSection: data.campaignData?.squaddies,
            missionSection: data.squaddies,
        },
        {
            dataObjectType:
                DataObjectType.OUT_OF_BATTLE_SQUADDIE_ATTRIBUTE_SHEET,
            campaignSection: data.campaignData?.attributeSheets,
            missionSection: data.attributeSheets,
        },
        {
            dataObjectType: DataObjectType.SQUADDIE_ITEM,
            campaignSection: data.campaignData?.items,
            missionSection: data.items,
        },
        {
            dataObjectType: DataObjectType.SQUADDIE_ACTION,
            campaignSection: data.campaignData?.actions,
            missionSection: data.actions,
        },
    ]
    return sharedSections.flatMap(
        ({ dataObjectType, campaignSection, missionSection }) => {
            const campaignEntryIds = extractEntryIds(campaignSection)
            return [...extractEntryIds(missionSection)]
                .filter((entryId) => campaignEntryIds.has(entryId))
                .map((entryId) => ({
                    reason: MissionLoadWarningReason.MISSION_OVERRIDES_CAMPAIGN_ENTRY,
                    dataObjectType,
                    entryId,
                }))
        }
    )
}

const extractEntryIds = (section: unknown): Set<string> =>
    new Set(
        MissionResourceLoader.extractEntriesFromJson(section)
            .map(DataLoadService.extractEntryId)
            .filter((entryId) => entryId !== undefined)
    )
