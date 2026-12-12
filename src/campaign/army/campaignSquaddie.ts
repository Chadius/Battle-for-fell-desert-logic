import { z } from "zod"
import {
    type SafeDeserializeResult,
    DataLoadService,
} from "../../dataLoad/dataLoadService.js"

export interface CampaignSquaddieInjury {
    duration?: number
}

export const DEFAULT_INJURY_DURATION_IN_MISSIONS = 1

export interface CampaignSquaddie {
    id: string
    outOfBattleAttributeSheetId: string
    outOfBattleSquaddieId: string
    isLeader: boolean
    injury?: CampaignSquaddieInjury
    injuryHistory: string[]
}

const campaignSquaddieInjurySchema = z.strictObject({
    duration: z.number().int().positive().optional(),
})

export const campaignSquaddieSchema = z.object({
    id: z.string().min(1),
    outOfBattleAttributeSheetId: z.string().min(1),
    outOfBattleSquaddieId: z.string().min(1),
    isLeader: z.boolean(),
    injury: campaignSquaddieInjurySchema.optional(),
    injuryHistory: z.array(z.string().min(1)),
})

export type SerializedCampaignSquaddie = z.infer<typeof campaignSquaddieSchema>

export const CampaignSquaddieService = {
    new: ({
        id,
        outOfBattleAttributeSheetId,
        outOfBattleSquaddieId,
        isLeader,
        injury,
        injuryHistory,
    }: {
        id: string
        outOfBattleAttributeSheetId: string
        outOfBattleSquaddieId: string
        isLeader?: boolean
        injury?: CampaignSquaddieInjury
        injuryHistory?: string[]
    }): CampaignSquaddie =>
        validatedCampaignSquaddie(
            {
                id,
                outOfBattleAttributeSheetId,
                outOfBattleSquaddieId,
                isLeader: isLeader ?? false,
                injury,
                injuryHistory: injuryHistory ?? [],
            },
            "new"
        ),
    clone: (original: CampaignSquaddie): CampaignSquaddie => clone(original),
    serialize: (
        campaignSquaddie: CampaignSquaddie
    ): SerializedCampaignSquaddie => {
        throwIfSquaddieIsUndefined(campaignSquaddie, "serialize")
        return {
            id: campaignSquaddie.id,
            outOfBattleAttributeSheetId:
                campaignSquaddie.outOfBattleAttributeSheetId,
            outOfBattleSquaddieId: campaignSquaddie.outOfBattleSquaddieId,
            isLeader: campaignSquaddie.isLeader,
            injury: cloneInjury(campaignSquaddie.injury),
            injuryHistory: [...campaignSquaddie.injuryHistory],
        }
    },
    safeDeserialize: (data: unknown): SafeDeserializeResult<CampaignSquaddie> =>
        DataLoadService.safeDeserializeWithSchema({
            schema: campaignSquaddieSchema,
            data,
            build: buildCampaignSquaddieFromSerialized,
        }),
    deserialize: (data: unknown): CampaignSquaddie =>
        validatedCampaignSquaddie(data, "deserialize"),
    injureSquaddie: ({
        campaignSquaddie,
        missionId,
        injury,
    }: {
        campaignSquaddie: CampaignSquaddie
        missionId: string
        injury: CampaignSquaddieInjury
    }): CampaignSquaddie =>
        validatedCampaignSquaddie(
            {
                ...campaignSquaddie,
                injury,
                injuryHistory: [...campaignSquaddie.injuryHistory, missionId],
            },
            "injureSquaddie"
        ),
    recoverFromInjuryByOneMission: (
        campaignSquaddie: CampaignSquaddie
    ): CampaignSquaddie => recoverFromInjuryByOneMission(campaignSquaddie),
    isInjured: (campaignSquaddie: CampaignSquaddie): boolean =>
        isInjured(campaignSquaddie),
    isPermanentlyInjured: (campaignSquaddie: CampaignSquaddie): boolean =>
        isPermanentlyInjured(campaignSquaddie),
}

const isInjured = (campaignSquaddie: CampaignSquaddie): boolean =>
    campaignSquaddie.injury != undefined

const isPermanentlyInjured = (campaignSquaddie: CampaignSquaddie): boolean =>
    isInjured(campaignSquaddie) &&
    campaignSquaddie.injury!.duration == undefined

const recoverFromInjuryByOneMission = (
    campaignSquaddie: CampaignSquaddie
): CampaignSquaddie => {
    if (!isInjured(campaignSquaddie) || isPermanentlyInjured(campaignSquaddie))
        return clone(campaignSquaddie)
    const remainingDuration = campaignSquaddie.injury!.duration!
    return {
        ...clone(campaignSquaddie),
        injury:
            remainingDuration > 1
                ? { duration: remainingDuration - 1 }
                : undefined,
    }
}

const cloneInjury = (
    injury: CampaignSquaddieInjury | undefined
): CampaignSquaddieInjury | undefined =>
    injury == undefined ? undefined : { ...injury }

const clone = (original: CampaignSquaddie): CampaignSquaddie => ({
    ...original,
    injury: cloneInjury(original.injury),
    injuryHistory: [...original.injuryHistory],
})

const throwIfSquaddieIsUndefined = (
    campaignSquaddie: CampaignSquaddie,
    callName: string
) => {
    if (campaignSquaddie == undefined)
        throw new Error(
            `[CampaignSquaddieService.${callName}]: campaignSquaddie must be defined`
        )
}

const buildCampaignSquaddieFromSerialized = (
    serialized: SerializedCampaignSquaddie
): CampaignSquaddie => serialized

const validatedCampaignSquaddie = (
    data: unknown,
    callName: string
): CampaignSquaddie =>
    DataLoadService.valueOrThrow({
        result: CampaignSquaddieService.safeDeserialize(data),
        callerName: `CampaignSquaddieService.${callName}`,
    })
