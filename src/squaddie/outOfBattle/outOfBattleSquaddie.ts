import { z } from "zod"
import {
    type SafeDeserializeResult,
    DataLoadService,
} from "../../dataLoad/dataLoadService.js"
import {
    SquaddieAffiliation,
    type TSquaddieAffiliation,
} from "../../affiliation/affiliation.js"

export interface OutOfBattleSquaddie {
    id: string
    attributeSheetId: string
    actionIds: string[]
    affiliation: TSquaddieAffiliation
}

export const outOfBattleSquaddieSchema = z.object({
    id: z.string().min(1),
    attributeSheetId: z.string().min(1),
    actionIds: z.array(z.string()),
    affiliation: z.enum([
        SquaddieAffiliation.PLAYER,
        SquaddieAffiliation.ENEMY,
        SquaddieAffiliation.ALLY,
        SquaddieAffiliation.NONE,
    ]),
})

export type SerializedOutOfBattleSquaddie = z.infer<
    typeof outOfBattleSquaddieSchema
>

export const OutOfBattleSquaddieService = {
    new: ({
        id,
        attributeSheetId,
        actionIds,
        affiliation,
    }: Omit<OutOfBattleSquaddie, "actionIds"> &
        Partial<OutOfBattleSquaddie>): OutOfBattleSquaddie => {
        return {
            id,
            actionIds: actionIds ?? [],
            attributeSheetId,
            affiliation,
        }
    },
    clone: (original: OutOfBattleSquaddie): OutOfBattleSquaddie => {
        return {
            ...original,
        }
    },
    serialize: (
        squaddie: OutOfBattleSquaddie
    ): SerializedOutOfBattleSquaddie => {
        return {
            id: squaddie.id,
            attributeSheetId: squaddie.attributeSheetId,
            actionIds: [...squaddie.actionIds],
            affiliation: squaddie.affiliation,
        }
    },
    safeDeserialize: (
        data: unknown
    ): SafeDeserializeResult<OutOfBattleSquaddie> =>
        DataLoadService.safeDeserializeWithSchema({
            schema: outOfBattleSquaddieSchema,
            data,
            build: buildOutOfBattleSquaddieFromSerialized,
        }),
    deserialize: (data: unknown): OutOfBattleSquaddie =>
        DataLoadService.valueOrThrow({
            result: OutOfBattleSquaddieService.safeDeserialize(data),
            callerName: "OutOfBattleSquaddieService.deserialize",
        }),
}

const buildOutOfBattleSquaddieFromSerialized = (
    serialized: SerializedOutOfBattleSquaddie
): OutOfBattleSquaddie => {
    return {
        id: serialized.id,
        attributeSheetId: serialized.attributeSheetId,
        actionIds: [...serialized.actionIds],
        affiliation: serialized.affiliation,
    }
}
