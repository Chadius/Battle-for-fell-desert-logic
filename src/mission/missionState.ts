import { z } from "zod"
import {
    type SafeDeserializeResult,
    DataLoadService,
} from "../dataLoad/dataLoadService.js"
import {
    type MissionObjective,
    missionObjectiveSchema,
    MissionObjectiveService,
    type SerializedMissionObjective,
} from "./missionObjective.js"
import {
    type MissionTurn,
    missionTurnSchema,
    MissionTurnService,
    type SerializedMissionTurn,
} from "./missionTurn.js"
import {
    type MissionHistory,
    MissionHistoryService,
    type SerializedMissionHistory,
    missionHistorySchema,
} from "./history/missionHistory.js"
import type { TTurnControllerType } from "./turnController.js"
import type { TSquaddieAffiliation } from "../affiliation/affiliation.js"
import type { StrategyControllerOverrides } from "./strategyController.js"
import type { DebugFlags } from "./debugFlags.js"
import type { ChallengeModifierSetting } from "../squaddieAction/calculate/challengeModifier/challengeModifierSetting.js"
import {
    type MissionDeployment,
    missionDeploymentSchema,
    MissionDeploymentService,
    type SerializedMissionDeployment,
} from "./missionDeployment.js"
import {
    type MissionStatistics,
    missionStatisticsSchema,
    MissionStatisticsService,
    type SerializedMissionStatistics,
} from "./missionStatistics.js"
import {
    type CampaignSquaddieDeploymentCoordinateCollection,
    CampaignSquaddieDeploymentCoordinateCollectionService,
} from "./campaignSquaddieDeploymentCoordinateCollection.js"
import {
    campaignSquaddieDeploymentCoordinateSchema,
    CampaignSquaddieDeploymentCoordinateService,
    type SerializedCampaignSquaddieDeploymentCoordinate,
} from "./campaignSquaddieDeploymentCoordinate.js"
import {
    type DeployedCampaignSquaddie,
    deployedCampaignSquaddieSchema,
    DeployedCampaignSquaddieService,
    type SerializedDeployedCampaignSquaddie,
} from "./deployedCampaignSquaddie.js"

export interface MissionState {
    id: string
    mapId: string
    objectives: MissionObjective[]
    turn: MissionTurn
    history?: MissionHistory
    missionStatistics?: MissionStatistics
    overrides?: MissionStateOverrides
    deployments?: {
        required: MissionDeployment[]
        completedDeploymentIds: string[]
    }
    campaignSquaddieDeploymentCoordinates?: CampaignSquaddieDeploymentCoordinateCollection
    deployedCampaignSquaddies?: DeployedCampaignSquaddie[]
}

export const missionStateSchema = z.object({
    id: z.string().min(1),
    mapId: z.string().min(1),
    objectives: z.array(missionObjectiveSchema),
    turn: missionTurnSchema,
    history: missionHistorySchema.optional(),
    missionStatistics: missionStatisticsSchema.optional(),
    deployments: z
        .object({
            required: z.array(missionDeploymentSchema),
            completedDeploymentIds: z.array(z.string()),
        })
        .optional(),
    campaignSquaddieDeploymentCoordinates: z
        .array(campaignSquaddieDeploymentCoordinateSchema)
        .optional(),
    deployedCampaignSquaddies: z
        .array(deployedCampaignSquaddieSchema)
        .optional(),
})

export type SerializedMissionState = {
    id: string
    mapId: string
    objectives: SerializedMissionObjective[]
    turn: SerializedMissionTurn
    history?: SerializedMissionHistory
    missionStatistics?: SerializedMissionStatistics
    deployments?: {
        required: SerializedMissionDeployment[]
        completedDeploymentIds: string[]
    }
    campaignSquaddieDeploymentCoordinates?: SerializedCampaignSquaddieDeploymentCoordinate[]
    deployedCampaignSquaddies?: SerializedDeployedCampaignSquaddie[]
}

export interface MissionStateOverrides {
    controllerType?: {
        affiliation?: Partial<Record<TSquaddieAffiliation, TTurnControllerType>>
        squaddie?: Record<string, TTurnControllerType>
    }
    strategy?: StrategyControllerOverrides
    debugFlags?: DebugFlags
    challengeModifierSetting?: ChallengeModifierSetting
}

export const MissionStateService = {
    new: ({
        id,
        mapId,
        objectives,
        turn,
        history,
        missionStatistics,
        overrides,
        deployments,
        campaignSquaddieDeploymentCoordinates,
    }: {
        id: string
        mapId: string
        objectives?: MissionObjective[]
        turn?: MissionTurn
        history?: MissionHistory
        missionStatistics?: MissionStatistics
        overrides?: MissionStateOverrides
        deployments?: { required: MissionDeployment[] }
        campaignSquaddieDeploymentCoordinates?: CampaignSquaddieDeploymentCoordinateCollection
    }): MissionState => {
        if (id == undefined || id.length === 0) {
            throw new Error(
                "[MissionStateService.new]: id must be defined and not empty"
            )
        }

        if (mapId == undefined || mapId.length === 0) {
            throw new Error(
                "[MissionStateService.new]: mapId must be defined and not empty"
            )
        }

        return {
            id,
            mapId,
            objectives: objectives ?? [],
            turn: turn ?? MissionTurnService.new(),
            history: history ?? MissionHistoryService.new(),
            missionStatistics:
                missionStatistics ?? MissionStatisticsService.new(),
            overrides,
            deployments: deployments
                ? {
                      required: deployments.required,
                      completedDeploymentIds: [],
                  }
                : undefined,
            campaignSquaddieDeploymentCoordinates,
        }
    },

    getPendingDeployments: (
        missionState: MissionState
    ): MissionDeployment[] => {
        if (missionState.deployments == undefined) return []
        const completed = new Set(
            missionState.deployments.completedDeploymentIds
        )
        return missionState.deployments.required.filter(
            (d) => !completed.has(d.id)
        )
    },

    recordDeployedCampaignSquaddies: (
        missionState: MissionState,
        deployedCampaignSquaddies: DeployedCampaignSquaddie[]
    ): MissionState => ({
        ...missionState,
        deployedCampaignSquaddies: deployedCampaignSquaddies.map(
            DeployedCampaignSquaddieService.clone
        ),
    }),

    markDeploymentComplete: (
        missionState: MissionState,
        deploymentId: string
    ): MissionState => {
        if (missionState.deployments == undefined) return missionState
        if (
            missionState.deployments.completedDeploymentIds.includes(
                deploymentId
            )
        )
            return missionState
        return {
            ...missionState,
            deployments: {
                required: [...missionState.deployments.required],
                completedDeploymentIds: [
                    ...missionState.deployments.completedDeploymentIds,
                    deploymentId,
                ],
            },
        }
    },

    createFromJSON: (data: {
        id: string
        mapId: string
        objectives?: any[]
        turn?: any
        history?: any
        missionStatistics?: any
    }): MissionState => {
        const parsedObjectives = data.objectives?.map((obj) =>
            MissionObjectiveService.createFromJSON(obj)
        )
        const parsedTurn = data.turn
            ? MissionTurnService.createFromJSON(data.turn)
            : undefined
        const parsedHistory = data.history
            ? MissionHistoryService.createFromJSON(data.history)
            : undefined
        const parsedMissionStatistics = data.missionStatistics
            ? MissionStatisticsService.createFromJSON(data.missionStatistics)
            : undefined

        return MissionStateService.new({
            id: data.id,
            mapId: data.mapId,
            objectives: parsedObjectives,
            turn: parsedTurn,
            history: parsedHistory,
            missionStatistics: parsedMissionStatistics,
        })
    },

    serialize: (state: MissionState): SerializedMissionState => {
        return {
            id: state.id,
            mapId: state.mapId,
            objectives: state.objectives.map(MissionObjectiveService.serialize),
            turn: MissionTurnService.serialize(state.turn),
            history: state.history
                ? MissionHistoryService.serialize(state.history)
                : undefined,
            missionStatistics: state.missionStatistics
                ? MissionStatisticsService.serialize(state.missionStatistics)
                : undefined,
            deployments: state.deployments
                ? {
                      required: state.deployments.required.map(
                          MissionDeploymentService.serialize
                      ),
                      completedDeploymentIds: [
                          ...state.deployments.completedDeploymentIds,
                      ],
                  }
                : undefined,
            campaignSquaddieDeploymentCoordinates:
                state.campaignSquaddieDeploymentCoordinates
                    ? CampaignSquaddieDeploymentCoordinateCollectionService.serialize(
                          state.campaignSquaddieDeploymentCoordinates
                      )
                    : undefined,
            deployedCampaignSquaddies: state.deployedCampaignSquaddies?.map(
                DeployedCampaignSquaddieService.clone
            ),
        }
    },

    safeDeserialize: (data: unknown): SafeDeserializeResult<MissionState> =>
        DataLoadService.safeDeserializeWithSchema({
            schema: missionStateSchema,
            data,
            build: buildMissionStateFromSerialized,
        }),

    deserialize: (data: unknown): MissionState =>
        DataLoadService.valueOrThrow({
            result: MissionStateService.safeDeserialize(data),
            callerName: "MissionStateService.deserialize",
        }),
}

const buildMissionStateFromSerialized = (
    serialized: z.infer<typeof missionStateSchema>
): MissionState => {
    const objectives = serialized.objectives.map((objective) =>
        MissionObjectiveService.createFromJSON(objective)
    )
    const turn = MissionTurnService.createFromJSON(
        serialized.turn as Parameters<
            typeof MissionTurnService.createFromJSON
        >[0]
    )
    const history = serialized.history
        ? MissionHistoryService.createFromJSON(
              serialized.history as Parameters<
                  typeof MissionHistoryService.createFromJSON
              >[0]
          )
        : undefined
    const missionStatistics = serialized.missionStatistics
        ? MissionStatisticsService.createFromJSON(serialized.missionStatistics)
        : undefined

    return {
        id: serialized.id,
        mapId: serialized.mapId,
        objectives,
        turn,
        history,
        missionStatistics,
        deployments: serialized.deployments
            ? {
                  required: serialized.deployments.required.map((deployment) =>
                      MissionDeploymentService.new(deployment)
                  ),
                  completedDeploymentIds: [
                      ...serialized.deployments.completedDeploymentIds,
                  ],
              }
            : undefined,
        campaignSquaddieDeploymentCoordinates:
            serialized.campaignSquaddieDeploymentCoordinates
                ? serialized.campaignSquaddieDeploymentCoordinates.reduce(
                      (collection, campaignSquaddieDeploymentCoordinate) =>
                          CampaignSquaddieDeploymentCoordinateCollectionService.addOrUpdate(
                              {
                                  collection,
                                  campaignSquaddieDeploymentCoordinate:
                                      CampaignSquaddieDeploymentCoordinateService.new(
                                          campaignSquaddieDeploymentCoordinate
                                      ),
                              }
                          ),
                      CampaignSquaddieDeploymentCoordinateCollectionService.new()
                  )
                : undefined,
        deployedCampaignSquaddies: serialized.deployedCampaignSquaddies,
    }
}
