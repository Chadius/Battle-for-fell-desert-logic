import { z } from "zod"
import {
    type SafeDeserializeResult,
    DataLoadService,
} from "../dataLoad/dataLoadService.js"
import { type TProficiencyType } from "../proficiency/proficiencyLevel.js"

export interface SquaddieItem {
    id: string
    numberOfUses?: number
    passiveProficiencyBonuses: Map<TProficiencyType, number>
    actionIds: Set<string>
}

export const squaddieItemSchema = z.object({
    id: z.string().min(1),
    numberOfUses: z.number().optional(),
    passiveProficiencyBonuses: z.record(z.string(), z.number()),
    actionIds: z.array(z.string()),
})

export type SerializedSquaddieItem = z.infer<typeof squaddieItemSchema>

export const SquaddieItemService = {
    new: ({
        id,
        numberOfUses,
        passiveProficiencyBonuses,
        actionIds,
    }: {
        id: string
        numberOfUses?: number
        passiveProficiencyBonuses?: { [t in TProficiencyType]?: number }
        actionIds?: string[]
    }): SquaddieItem => {
        const passiveProficiencyBonusEntries: [TProficiencyType, number][] =
            Object.entries(passiveProficiencyBonuses ?? {}).map(
                ([str, amount]) => {
                    return [str as TProficiencyType, amount]
                }
            )

        return {
            id,
            numberOfUses,
            passiveProficiencyBonuses: new Map(passiveProficiencyBonusEntries),
            actionIds: new Set(actionIds ?? []),
        }
    },
    getPassiveProficiencyBonuses: (
        squaddieItem: SquaddieItem
    ): Map<TProficiencyType, number> => {
        throwIfItemIsUndefined(squaddieItem, "getPassiveProficiencyBonuses")
        return new Map(squaddieItem.passiveProficiencyBonuses)
    },
    serialize: (item: SquaddieItem): SerializedSquaddieItem => {
        const passiveProficiencyBonuses: Record<string, number> = {}
        item.passiveProficiencyBonuses.forEach((value, key) => {
            passiveProficiencyBonuses[key] = value
        })
        return {
            id: item.id,
            numberOfUses: item.numberOfUses,
            passiveProficiencyBonuses,
            actionIds: Array.from(item.actionIds),
        }
    },
    safeDeserialize: (data: unknown): SafeDeserializeResult<SquaddieItem> =>
        DataLoadService.safeDeserializeWithSchema({
            schema: squaddieItemSchema,
            data,
            build: buildSquaddieItemFromSerialized,
        }),
    deserialize: (data: unknown): SquaddieItem =>
        DataLoadService.valueOrThrow({
            result: SquaddieItemService.safeDeserialize(data),
            callerName: "SquaddieItemService.deserialize",
        }),
}

const throwIfItemIsUndefined = (
    squaddieItem: SquaddieItem,
    callName: string
) => {
    if (squaddieItem == undefined)
        throw new Error(
            `[SquaddieItemService.${callName}]: squaddieItem must be defined`
        )
}

const buildSquaddieItemFromSerialized = (
    serialized: SerializedSquaddieItem
): SquaddieItem => {
    return {
        id: serialized.id,
        numberOfUses: serialized.numberOfUses,
        passiveProficiencyBonuses: new Map(
            Object.entries(serialized.passiveProficiencyBonuses) as [
                TProficiencyType,
                number,
            ][]
        ),
        actionIds: new Set(serialized.actionIds),
    }
}
