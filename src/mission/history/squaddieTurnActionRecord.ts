import { z } from "zod"
import type { EnumLike } from "../../enum.js"
import type { SquaddieAction } from "../../squaddieAction/squaddieAction.js"
import {
    type SerializedSquaddieChange,
    type SquaddieChange,
    squaddieChangeSchema,
    SquaddieChangeService,
} from "../../squaddieAction/calculate/result/squaddieChange.js"
import {
    SquaddieAffiliation,
    SquaddieAffiliationService,
    type TSquaddieAffiliation,
} from "../../affiliation/affiliation.js"
import { DegreeOfSuccess } from "../../degreesOfSuccess/degreeOfSuccess.js"
import { SquaddieIdConverterService } from "../../squaddie/idConverterService.js"
import {
    type BattleSquaddieId,
    battleSquaddieIdSchema,
    BattleSquaddieIdService,
} from "../../squaddie/inBattle/battleSquaddieId.js"
import {
    type MissionStatistics,
    missionStatisticsSchema,
} from "../missionStatistics.js"

export interface SquaddieTurnActionRecord {
    action: {
        id: string
    }
    squaddieChanges: SquaddieChange[]
    actor?: BattleSquaddieId
    sequenceNumber?: number
    missionStatisticsChange?: MissionStatistics
}

export type SerializedSquaddieTurnActionRecord = Omit<
    SquaddieTurnActionRecord,
    "squaddieChanges"
> & {
    squaddieChanges: SerializedSquaddieChange[]
}

export const squaddieTurnActionRecordSchema = z.object({
    action: z.object({ id: z.string() }),
    squaddieChanges: z.array(squaddieChangeSchema),
    actor: battleSquaddieIdSchema.optional(),
    sequenceNumber: z.number().optional(),
    missionStatisticsChange: missionStatisticsSchema.optional(),
})

export const SquaddieTurnActionRecordUndoBlockedReason = {
    NO_ACTION_TO_UNDO: "NO_ACTION_TO_UNDO",
    NO_RECORDED_RESULTS: "NO_RECORDED_RESULTS",
    ACTION_TYPE_CANNOT_BE_UNDONE: "ACTION_TYPE_CANNOT_BE_UNDONE",
    ACTION_TARGETED_ENEMIES: "ACTION_TARGETED_ENEMIES",
    ACTOR_IS_NOT_PLAYER_AFFILIATED: "ACTOR_IS_NOT_PLAYER_AFFILIATED",
    NO_HUMAN_SQUADDIE_CAN_ACT_AFTERWARD: "NO_HUMAN_SQUADDIE_CAN_ACT_AFTERWARD",
} as const satisfies Record<string, string>
export type TSquaddieTurnActionRecordUndoBlockedReason = EnumLike<
    typeof SquaddieTurnActionRecordUndoBlockedReason
>

export type UndoAvailability =
    | { canUndo: true }
    | { canUndo: false; reason: TSquaddieTurnActionRecordUndoBlockedReason }

export type LastActionUndoAvailability =
    | { canUndo: true; actionToUndo: SquaddieTurnActionRecord }
    | { canUndo: false; reason: TSquaddieTurnActionRecordUndoBlockedReason }

export type UndoResult =
    | { success: true; removedAction: SquaddieTurnActionRecord }
    | { success: false; reason: TSquaddieTurnActionRecordUndoBlockedReason }

export interface UndoBlockedReasonForActionRecordInput {
    squaddieTurnActionRecord: SquaddieTurnActionRecord
    squaddieAffiliations: Map<string, TSquaddieAffiliation>
    squaddieAction: SquaddieAction | undefined
}

export interface UndoBlockedReasonForActionInput {
    actor: BattleSquaddieId
    targets: BattleSquaddieId[]
    squaddieAffiliations: Map<string, TSquaddieAffiliation>
    squaddieAction: SquaddieAction | undefined
}

export const SquaddieTurnActionRecordService = {
    new: ({
        action,
        squaddieChanges,
        actor,
        sequenceNumber,
        missionStatisticsChange,
    }: {
        action: SquaddieAction
        squaddieChanges: SquaddieChange[]
        actor?: BattleSquaddieId
        sequenceNumber?: number
        missionStatisticsChange?: MissionStatistics
    }): SquaddieTurnActionRecord => {
        throwIfActionDataIsInvalid(action, "new")

        if (!squaddieChanges || squaddieChanges.length === 0) {
            throw new Error(
                "[SquaddieTurnActionRecordService.new]: SquaddieChanges must have at least one entry"
            )
        }

        squaddieChanges.forEach((result) => {
            throwIfResultIsInvalid(result, "new")
        })
        return newSquaddieTurnActionRecordService(
            action,
            squaddieChanges.map((r) => SquaddieChangeService.clone(r)),
            actor,
            sequenceNumber,
            missionStatisticsChange
        )
    },

    clone: (original: SquaddieTurnActionRecord): SquaddieTurnActionRecord => {
        return newSquaddieTurnActionRecordService(
            original.action,
            original.squaddieChanges,
            original.actor,
            original.sequenceNumber,
            original.missionStatisticsChange
        )
    },

    createFromJSON: (data: {
        action: { id: string }
        squaddieChanges: SerializedSquaddieChange[]
        actor?: BattleSquaddieId
        sequenceNumber?: number
        missionStatisticsChange?: MissionStatistics
    }): SquaddieTurnActionRecord => {
        throwIfActionDataIsInvalid(data.action, "createFromJSON")

        if (!data.squaddieChanges || data.squaddieChanges.length === 0) {
            throw new Error(
                "[SquaddieTurnActionRecordService.createFromJSON]: squaddieChanges must have at least one entry"
            )
        }

        data.squaddieChanges.forEach((result) => {
            throwIfResultIsInvalid(result, "createFromJSON")
        })

        return {
            action: { ...data.action },
            squaddieChanges: data.squaddieChanges.map((result) =>
                SquaddieChangeService.deserialize(result)
            ),
            actor: data.actor ? { ...data.actor } : undefined,
            sequenceNumber: data.sequenceNumber,
            missionStatisticsChange: copyMissionStatisticsChange(
                data.missionStatisticsChange
            ),
        }
    },

    getActionId: (entry: SquaddieTurnActionRecord): string => {
        throwIfEntryIsUndefined(entry, "getActionId")
        return entry.action.id
    },

    getResults: (entry: SquaddieTurnActionRecord): SquaddieChange[] => {
        throwIfEntryIsUndefined(entry, "getResults")
        return entry.squaddieChanges.map((result) =>
            SquaddieChangeService.clone(result)
        )
    },

    serialize: (
        squaddieTurnActionRecord: SquaddieTurnActionRecord
    ): SerializedSquaddieTurnActionRecord => {
        return {
            action: { ...squaddieTurnActionRecord.action },
            squaddieChanges: squaddieTurnActionRecord.squaddieChanges.map(
                (result) => SquaddieChangeService.serialize(result)
            ),
            actor: squaddieTurnActionRecord.actor
                ? { ...squaddieTurnActionRecord.actor }
                : undefined,
            sequenceNumber: squaddieTurnActionRecord.sequenceNumber,
            missionStatisticsChange: copyMissionStatisticsChange(
                squaddieTurnActionRecord.missionStatisticsChange
            ),
        }
    },

    calculateUndoBlockedReasonForActionRecord: ({
        squaddieTurnActionRecord,
        squaddieAffiliations,
        squaddieAction,
    }: UndoBlockedReasonForActionRecordInput): TSquaddieTurnActionRecordUndoBlockedReason | null => {
        const actorResult = squaddieTurnActionRecord.squaddieChanges[0]
        if (actorResult == undefined)
            return SquaddieTurnActionRecordUndoBlockedReason.NO_RECORDED_RESULTS

        return SquaddieTurnActionRecordService.calculateUndoBlockedReasonForAction(
            {
                actor: actorResult.battleSquaddieId,
                targets: SquaddieChangeService.battleSquaddieIds(
                    squaddieTurnActionRecord.squaddieChanges
                ),
                squaddieAffiliations,
                squaddieAction,
            }
        )
    },

    calculateUndoBlockedReasonForAction: (
        input: UndoBlockedReasonForActionInput
    ): TSquaddieTurnActionRecordUndoBlockedReason | null =>
        actionCannotSucceedReason(input) ??
        actorIsNotPlayerAffiliatedReason(input) ??
        actionTargetedEnemiesReason(input),
}

const actionCannotSucceedReason = ({
    squaddieAction,
}: UndoBlockedReasonForActionInput): TSquaddieTurnActionRecordUndoBlockedReason | null =>
    squaddieAction?.degreesOfSuccess?.some(
        (degreeOfSuccess) =>
            degreeOfSuccess != DegreeOfSuccess.SUCCESS &&
            degreeOfSuccess != DegreeOfSuccess.CRITICAL
    )
        ? SquaddieTurnActionRecordUndoBlockedReason.ACTION_TYPE_CANNOT_BE_UNDONE
        : null

const actorIsNotPlayerAffiliatedReason = ({
    actor,
    squaddieAffiliations,
}: UndoBlockedReasonForActionInput): TSquaddieTurnActionRecordUndoBlockedReason | null =>
    affiliationOrThrow(squaddieAffiliations, actor) ===
    SquaddieAffiliation.PLAYER
        ? null
        : SquaddieTurnActionRecordUndoBlockedReason.ACTOR_IS_NOT_PLAYER_AFFILIATED

const actionTargetedEnemiesReason = ({
    actor,
    targets,
    squaddieAffiliations,
}: UndoBlockedReasonForActionInput): TSquaddieTurnActionRecordUndoBlockedReason | null => {
    const actorAffiliation = affiliationOrThrow(squaddieAffiliations, actor)
    const targetedAnEnemy = targets
        .filter(
            (target) => !BattleSquaddieIdService.isSameSquaddie(target, actor)
        )
        .some(
            (target) =>
                !SquaddieAffiliationService.areFriends({
                    actor: actorAffiliation,
                    target: affiliationOrThrow(squaddieAffiliations, target),
                })
        )
    return targetedAnEnemy
        ? SquaddieTurnActionRecordUndoBlockedReason.ACTION_TARGETED_ENEMIES
        : null
}

const affiliationOrThrow = (
    squaddieAffiliations: Map<string, TSquaddieAffiliation>,
    battleSquaddieId: BattleSquaddieId
): TSquaddieAffiliation => {
    const squaddieKey =
        SquaddieIdConverterService.squaddieIdToKey(battleSquaddieId)
    const affiliation = squaddieAffiliations.get(squaddieKey)
    if (!affiliation) {
        throw new Error(
            `[SquaddieTurnActionRecordService.calculateUndoBlockedReasonForAction]: ${squaddieKey} does not have an affiliation`
        )
    }
    return affiliation
}

const throwIfEntryIsUndefined = (
    entry: SquaddieTurnActionRecord,
    callName: string
) => {
    if (entry == undefined)
        throw new Error(
            `[SquaddieTurnActionRecordService.${callName}]: entry must be defined`
        )
}

const throwIfActionDataIsInvalid = (
    action: { id: string },
    callName: string
) => {
    if (action?.id == undefined)
        throw new Error(
            `[SquaddieTurnActionRecordService.${callName}]: action must have id`
        )
}

const throwIfResultIsInvalid = (
    squaddieChange: SquaddieChange | SerializedSquaddieChange,
    callName: string
) => {
    if (
        squaddieChange?.battleSquaddieId?.inBattleSquaddieId == undefined ||
        squaddieChange?.battleSquaddieId?.outOfBattleSquaddieId == undefined
    )
        throw new Error(
            `[SquaddieTurnActionRecordService.${callName}]: result must have a battleSquaddieId`
        )
}

const newSquaddieTurnActionRecordService = (
    action: { id: string },
    results: SquaddieChange[],
    actor: BattleSquaddieId | undefined,
    sequenceNumber: number | undefined,
    missionStatisticsChange: MissionStatistics | undefined
): SquaddieTurnActionRecord => {
    return {
        action: {
            id: action.id,
        },
        squaddieChanges: [...results],
        actor: actor ? { ...actor } : undefined,
        sequenceNumber,
        missionStatisticsChange: copyMissionStatisticsChange(
            missionStatisticsChange
        ),
    }
}

const copyMissionStatisticsChange = (
    missionStatisticsChange: MissionStatistics | undefined
): MissionStatistics | undefined =>
    missionStatisticsChange ? { ...missionStatisticsChange } : undefined
