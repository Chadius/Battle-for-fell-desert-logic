import { z } from "zod"
import type { AttributeScoreType } from "../../../proficiency/attributeScore.js"
import { AttributeScore } from "../../../proficiency/attributeScore.js"
import type {
    SquaddieCondition,
    TSquaddieConditionType,
} from "../../../proficiency/squaddieCondition.js"
import {
    squaddieConditionSchema,
    SquaddieConditionType,
} from "../../../proficiency/squaddieCondition.js"
import type { CoordinateMovePath } from "../../../coordinateMap/path/path.js"
import { coordinateMovePathSchema } from "../../../coordinateMap/path/path.js"
import {
    type BattleSquaddieId,
    battleSquaddieIdSchema,
    BattleSquaddieIdService,
} from "../../../squaddie/inBattle/battleSquaddieId.js"
import { SquaddieIdConverterService } from "../../../squaddie/idConverterService.js"

export type DamageResult = {
    net: number
    raw: number
    absorbed: number
    willKo: boolean
    type: AttributeScoreType | undefined
    sneakAttackDamage?: number
}

export type HealingResult = {
    net: number
    raw: number
}

export type ConditionAddResult = SquaddieCondition[]

type ConditionsByType = Map<
    TSquaddieConditionType,
    Omit<SquaddieCondition, "type">[]
>

type SerializedConditionsByType = {
    [squaddieConditionType: string]: Omit<SquaddieCondition, "type">[]
}

export interface SquaddieChange {
    battleSquaddieId: BattleSquaddieId
    actionPoints?: {
        spent: number
        restore?: {
            net: number
            raw: number
        }
    }
    damage?: DamageResult
    healing?: HealingResult
    conditionsAdded?: ConditionAddResult
    dispel?: {
        dispelledConditions?: ConditionsByType
        conditionTypes: {
            all?: boolean
            types?: TSquaddieConditionType[]
        }
        amount: number | undefined
    }
    treat?: {
        treatedConditions?: ConditionsByType
        conditionTypes: {
            all?: boolean
            types?: TSquaddieConditionType[]
        }
        amount: number | undefined
    }
    movement?: {
        expectedPath: CoordinateMovePath
    }
    cooldown?: {
        actionId: string
        turnsRemaining: number
    }
    actionUse?: {
        actionId: string
    }
    cooldownCleared?: {
        actionId: string
    }
    actionUseRefunded?: {
        actionId: string
    }
    multipleAttackPenalty?: {
        contribution: number
    }
    multipleAttackPenaltyRefunded?: {
        contribution: number
    }
}

export type SerializedSquaddieChange = Omit<
    SquaddieChange,
    "dispel" | "treat"
> & {
    dispel?: Omit<
        NonNullable<SquaddieChange["dispel"]>,
        "dispelledConditions"
    > & {
        dispelledConditions?: SerializedConditionsByType
    }
    treat?: Omit<NonNullable<SquaddieChange["treat"]>, "treatedConditions"> & {
        treatedConditions?: SerializedConditionsByType
    }
}

const conditionWithoutTypeSchema = squaddieConditionSchema.omit({ type: true })

const conditionsByTypeSchema = z.record(
    z.string(),
    z.array(conditionWithoutTypeSchema)
)

export const squaddieChangeSchema = z.object({
    battleSquaddieId: battleSquaddieIdSchema,
    actionPoints: z
        .object({
            spent: z.number(),
            restore: z.object({ net: z.number(), raw: z.number() }).optional(),
        })
        .optional(),
    damage: z
        .object({
            net: z.number(),
            raw: z.number(),
            absorbed: z.number(),
            willKo: z.boolean(),
            type: z.enum(AttributeScore).optional(),
            sneakAttackDamage: z.number().optional(),
        })
        .optional(),
    healing: z.object({ net: z.number(), raw: z.number() }).optional(),
    conditionsAdded: z.array(squaddieConditionSchema).optional(),
    dispel: z
        .object({
            conditionTypes: z.object({
                all: z.boolean().optional(),
                types: z.array(z.enum(SquaddieConditionType)).optional(),
            }),
            amount: z.number().optional(),
            dispelledConditions: conditionsByTypeSchema.optional(),
        })
        .optional(),
    treat: z
        .object({
            conditionTypes: z.object({
                all: z.boolean().optional(),
                types: z.array(z.enum(SquaddieConditionType)).optional(),
            }),
            amount: z.number().optional(),
            treatedConditions: conditionsByTypeSchema.optional(),
        })
        .optional(),
    movement: z.object({ expectedPath: coordinateMovePathSchema }).optional(),
    cooldown: z
        .object({ actionId: z.string(), turnsRemaining: z.number() })
        .optional(),
    actionUse: z.object({ actionId: z.string() }).optional(),
    cooldownCleared: z.object({ actionId: z.string() }).optional(),
    actionUseRefunded: z.object({ actionId: z.string() }).optional(),
    multipleAttackPenalty: z.object({ contribution: z.number() }).optional(),
    multipleAttackPenaltyRefunded: z
        .object({ contribution: z.number() })
        .optional(),
})

export const SquaddieChangeService = {
    battleSquaddieIds: (
        squaddieChanges: SquaddieChange[]
    ): BattleSquaddieId[] =>
        [
            ...new Set(
                squaddieChanges.map((squaddieChange) =>
                    SquaddieIdConverterService.squaddieIdToKey(
                        squaddieChange.battleSquaddieId
                    )
                )
            ),
        ].map(SquaddieIdConverterService.keyToSquaddieId),

    calculateActionPointChangeForSquaddie: (
        squaddieChanges: SquaddieChange[],
        battleSquaddieId: BattleSquaddieId
    ): number =>
        squaddieChanges
            .filter((squaddieChange) =>
                BattleSquaddieIdService.isSameSquaddie(
                    squaddieChange.battleSquaddieId,
                    battleSquaddieId
                )
            )
            .reduce(
                (actionPointChange, squaddieChange) =>
                    actionPointChange +
                    (squaddieChange.actionPoints?.restore?.net ?? 0) -
                    (squaddieChange.actionPoints?.spent ?? 0),
                0
            ),

    clone: (original: SquaddieChange): SquaddieChange =>
        structuredClone(original),

    serialize: (squaddieChange: SquaddieChange): SerializedSquaddieChange => {
        const { dispel, treat, ...otherFields } =
            structuredClone(squaddieChange)

        return {
            ...otherFields,
            dispel: dispel && {
                ...dispel,
                dispelledConditions: convertConditionsByTypeToObject(
                    dispel.dispelledConditions
                ),
            },
            treat: treat && {
                ...treat,
                treatedConditions: convertConditionsByTypeToObject(
                    treat.treatedConditions
                ),
            },
        }
    },

    deserialize: (serialized: SerializedSquaddieChange): SquaddieChange => {
        const { dispel, treat, ...otherFields } = structuredClone(serialized)

        return {
            ...otherFields,
            dispel: dispel && {
                ...dispel,
                dispelledConditions: convertConditionsByTypeToMap(
                    dispel.dispelledConditions
                ),
            },
            treat: treat && {
                ...treat,
                treatedConditions: convertConditionsByTypeToMap(
                    treat.treatedConditions
                ),
            },
        }
    },
}

const convertConditionsByTypeToObject = (
    conditionsByType: ConditionsByType | undefined
): SerializedConditionsByType | undefined =>
    conditionsByType && Object.fromEntries(conditionsByType)

const convertConditionsByTypeToMap = (
    conditionsByType: SerializedConditionsByType | undefined
): ConditionsByType | undefined =>
    conditionsByType &&
    new Map(
        Object.entries(conditionsByType) as [
            TSquaddieConditionType,
            Omit<SquaddieCondition, "type">[],
        ][]
    )
