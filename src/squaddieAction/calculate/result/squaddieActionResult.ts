import { z } from "zod"
import { AttributeScore } from "../../../proficiency/attributeScore.js"
import type { AttributeScoreType } from "../../../proficiency/attributeScore.js"
import {
    squaddieConditionSchema,
    SquaddieConditionType,
} from "../../../proficiency/squaddieCondition.js"
import type {
    SquaddieCondition,
    TSquaddieConditionType,
} from "../../../proficiency/squaddieCondition.js"
import { coordinateMovePathSchema } from "../../../coordinateMap/path/path.js"
import type { CoordinateMovePath } from "../../../coordinateMap/path/path.js"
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

export interface SquaddieActionResult {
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
        dispelledConditions?: Map<
            TSquaddieConditionType,
            Omit<SquaddieCondition, "type">[]
        >
        conditionTypes: {
            all?: boolean
            types?: TSquaddieConditionType[]
        }
        amount: number | undefined
    }
    treat?: {
        treatedConditions?: Map<
            TSquaddieConditionType,
            Omit<SquaddieCondition, "type">[]
        >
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

type ActionTrackingResultFields = Pick<
    SquaddieActionResult,
    | "cooldown"
    | "actionUse"
    | "cooldownCleared"
    | "actionUseRefunded"
    | "multipleAttackPenalty"
    | "multipleAttackPenaltyRefunded"
>

export type SerializedSquaddieActionResult = Omit<
    SquaddieActionResult,
    "dispel" | "treat"
> & {
    dispel?: Omit<
        NonNullable<SquaddieActionResult["dispel"]>,
        "dispelledConditions"
    > & {
        dispelledConditions?: {
            [key: string]: Omit<SquaddieCondition, "type">[]
        }
    }
    treat?: Omit<
        NonNullable<SquaddieActionResult["treat"]>,
        "treatedConditions"
    > & {
        treatedConditions?: {
            [key: string]: Omit<SquaddieCondition, "type">[]
        }
    }
}

const conditionWithoutTypeSchema = squaddieConditionSchema.omit({ type: true })

const conditionsByTypeSchema = z.record(
    z.string(),
    z.array(conditionWithoutTypeSchema)
)

export const squaddieActionResultSchema = z.object({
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

export const SquaddieActionResultService = {
    battleSquaddieIds: (results: SquaddieActionResult[]): BattleSquaddieId[] =>
        [
            ...new Set(
                results.map((result) =>
                    SquaddieIdConverterService.squaddieIdToKey(
                        result.battleSquaddieId
                    )
                )
            ),
        ].map(SquaddieIdConverterService.keyToSquaddieId),

    calculateActionPointChangeForSquaddie: (
        results: SquaddieActionResult[],
        battleSquaddieId: BattleSquaddieId
    ): number =>
        results
            .filter((result) =>
                BattleSquaddieIdService.isSameSquaddie(
                    result.battleSquaddieId,
                    battleSquaddieId
                )
            )
            .reduce(
                (actionPointChange, result) =>
                    actionPointChange +
                    (result.actionPoints?.restore?.net ?? 0) -
                    (result.actionPoints?.spent ?? 0),
                0
            ),

    clone: (original: SquaddieActionResult): SquaddieActionResult => {
        let cloned: SquaddieActionResult = {
            battleSquaddieId: { ...original.battleSquaddieId },
        }

        cloned = cloneActionPoints(original, cloned)
        cloned = cloneDamage(original, cloned)
        cloned = cloneHealing(original, cloned)
        cloned = cloneConditionsAdded(original, cloned)
        cloned = cloneDispel(original, cloned)
        cloned = cloneTreat(original, cloned)
        cloned = cloneMovement(original, cloned)
        cloned = copyActionTrackingFields(original, cloned)

        return cloned
    },

    serialize: (
        result: SquaddieActionResult
    ): SerializedSquaddieActionResult => {
        let serializable: SerializedSquaddieActionResult = {
            battleSquaddieId: { ...result.battleSquaddieId },
        }

        serializable = convertActionPointsToSerialized(result, serializable)
        serializable = convertDamageToSerialized(result, serializable)
        serializable = convertHealingToSerialized(result, serializable)
        serializable = convertConditionsAddedToSerialized(result, serializable)
        serializable = convertDispelToSerialized(result, serializable)
        serializable = convertTreatToSerialized(result, serializable)
        serializable = convertMovementToSerialized(result, serializable)
        serializable = copyActionTrackingFields(result, serializable)

        return serializable
    },

    deserialize: (
        serialized: SerializedSquaddieActionResult
    ): SquaddieActionResult => {
        let result: SquaddieActionResult = {
            battleSquaddieId: { ...serialized.battleSquaddieId },
        }

        result = convertActionPointsFromSerialized(serialized, result)
        result = convertDamageFromSerialized(serialized, result)
        result = convertHealingFromSerialized(serialized, result)
        result = convertConditionsAddedFromSerialized(serialized, result)
        result = convertDispelFromSerialized(serialized, result)
        result = convertTreatFromSerialized(serialized, result)
        result = convertMovementFromSerialized(serialized, result)
        result = copyActionTrackingFields(serialized, result)

        return result
    },
}

const actionTrackingFieldNames: (keyof ActionTrackingResultFields)[] = [
    "cooldown",
    "actionUse",
    "cooldownCleared",
    "actionUseRefunded",
    "multipleAttackPenalty",
    "multipleAttackPenaltyRefunded",
]

const copyActionTrackingFields = <T extends ActionTrackingResultFields>(
    source: ActionTrackingResultFields,
    destination: T
): T => {
    for (const fieldName of actionTrackingFieldNames) {
        const value = source[fieldName]
        if (value == undefined) continue
        Object.assign(destination, { [fieldName]: { ...value } })
    }
    return destination
}

const cloneActionPoints = (
    original: SquaddieActionResult,
    cloned: SquaddieActionResult
): SquaddieActionResult => {
    if (!original.actionPoints) return cloned

    cloned.actionPoints = {
        spent: original.actionPoints.spent,
        restore: original.actionPoints.restore
            ? { ...original.actionPoints.restore }
            : undefined,
    }
    return cloned
}

const cloneDamage = (
    original: SquaddieActionResult,
    cloned: SquaddieActionResult
): SquaddieActionResult => {
    if (!original.damage) return cloned

    cloned.damage = { ...original.damage }
    return cloned
}

const cloneHealing = (
    original: SquaddieActionResult,
    cloned: SquaddieActionResult
): SquaddieActionResult => {
    if (!original.healing) return cloned

    cloned.healing = { ...original.healing }
    return cloned
}

const cloneConditionsAdded = (
    original: SquaddieActionResult,
    cloned: SquaddieActionResult
): SquaddieActionResult => {
    if (!original.conditionsAdded) return cloned

    cloned.conditionsAdded = original.conditionsAdded.map((c) => ({ ...c }))
    return cloned
}

const cloneDispel = (
    original: SquaddieActionResult,
    cloned: SquaddieActionResult
): SquaddieActionResult => {
    if (!original.dispel) return cloned

    cloned.dispel = {
        conditionTypes: { ...original.dispel.conditionTypes },
        amount: original.dispel.amount,
    }

    if (original.dispel.dispelledConditions) {
        cloned.dispel.dispelledConditions = new Map()
        for (const [key, value] of original.dispel.dispelledConditions) {
            cloned.dispel.dispelledConditions.set(
                key,
                value.map((v) => ({ ...v }))
            )
        }
    }

    return cloned
}

const cloneTreat = (
    original: SquaddieActionResult,
    cloned: SquaddieActionResult
): SquaddieActionResult => {
    if (!original.treat) return cloned

    cloned.treat = {
        conditionTypes: { ...original.treat.conditionTypes },
        amount: original.treat.amount,
    }

    if (original.treat.treatedConditions) {
        cloned.treat.treatedConditions = new Map()
        for (const [key, value] of original.treat.treatedConditions) {
            cloned.treat.treatedConditions.set(
                key,
                value.map((v) => ({ ...v }))
            )
        }
    }

    return cloned
}

const cloneMovement = (
    original: SquaddieActionResult,
    cloned: SquaddieActionResult
): SquaddieActionResult => {
    if (!original.movement) return cloned

    cloned.movement = {
        expectedPath: {
            steps: original.movement.expectedPath.steps.map((step) => ({
                ...step,
            })),
            movementInstruction:
                original.movement.expectedPath.movementInstruction?.map(
                    (instruction) => ({
                        start: { ...instruction.start },
                        end: { ...instruction.end },
                        moveType: instruction.moveType,
                    })
                ),
        },
    }
    return cloned
}

const convertActionPointsToSerialized = (
    result: SquaddieActionResult,
    serializable: SerializedSquaddieActionResult
): SerializedSquaddieActionResult => {
    if (!result.actionPoints) return serializable

    serializable.actionPoints = {
        spent: result.actionPoints.spent,
        restore: result.actionPoints.restore
            ? { ...result.actionPoints.restore }
            : undefined,
    }
    return serializable
}

const convertDamageToSerialized = (
    result: SquaddieActionResult,
    serializable: SerializedSquaddieActionResult
): SerializedSquaddieActionResult => {
    if (!result.damage) return serializable

    serializable.damage = { ...result.damage }
    return serializable
}

const convertHealingToSerialized = (
    result: SquaddieActionResult,
    serializable: SerializedSquaddieActionResult
): SerializedSquaddieActionResult => {
    if (!result.healing) return serializable

    serializable.healing = { ...result.healing }
    return serializable
}

const convertConditionsAddedToSerialized = (
    result: SquaddieActionResult,
    serializable: SerializedSquaddieActionResult
): SerializedSquaddieActionResult => {
    if (!result.conditionsAdded) return serializable

    serializable.conditionsAdded = result.conditionsAdded.map((c) => ({ ...c }))
    return serializable
}

const convertDispelToSerialized = (
    result: SquaddieActionResult,
    serializable: SerializedSquaddieActionResult
): SerializedSquaddieActionResult => {
    if (!result.dispel) return serializable

    serializable.dispel = {
        conditionTypes: { ...result.dispel.conditionTypes },
        amount: result.dispel.amount,
    }

    if (result.dispel.dispelledConditions) {
        serializable.dispel.dispelledConditions = {}
        for (const [key, value] of result.dispel.dispelledConditions) {
            serializable.dispel.dispelledConditions[key] = value.map((v) => ({
                ...v,
            }))
        }
    }

    return serializable
}

const convertTreatToSerialized = (
    result: SquaddieActionResult,
    serializable: SerializedSquaddieActionResult
): SerializedSquaddieActionResult => {
    if (!result.treat) return serializable

    serializable.treat = {
        conditionTypes: { ...result.treat.conditionTypes },
        amount: result.treat.amount,
    }

    if (result.treat.treatedConditions) {
        serializable.treat.treatedConditions = {}
        for (const [key, value] of result.treat.treatedConditions) {
            serializable.treat.treatedConditions[key] = value.map((v) => ({
                ...v,
            }))
        }
    }

    return serializable
}

const convertMovementToSerialized = (
    result: SquaddieActionResult,
    serializable: SerializedSquaddieActionResult
): SerializedSquaddieActionResult => {
    if (!result.movement) return serializable

    serializable.movement = {
        expectedPath: {
            steps: result.movement.expectedPath.steps.map((step) => ({
                ...step,
            })),
            movementInstruction:
                result.movement.expectedPath.movementInstruction?.map(
                    (instruction) => ({
                        start: { ...instruction.start },
                        end: { ...instruction.end },
                        moveType: instruction.moveType,
                    })
                ),
        },
    }
    return serializable
}

const convertActionPointsFromSerialized = (
    serialized: SerializedSquaddieActionResult,
    result: SquaddieActionResult
): SquaddieActionResult => {
    if (!serialized.actionPoints) return result

    result.actionPoints = {
        spent: serialized.actionPoints.spent,
        restore: serialized.actionPoints.restore
            ? { ...serialized.actionPoints.restore }
            : undefined,
    }
    return result
}

const convertDamageFromSerialized = (
    serialized: SerializedSquaddieActionResult,
    result: SquaddieActionResult
): SquaddieActionResult => {
    if (!serialized.damage) return result

    result.damage = { ...serialized.damage }
    return result
}

const convertHealingFromSerialized = (
    serialized: SerializedSquaddieActionResult,
    result: SquaddieActionResult
): SquaddieActionResult => {
    if (!serialized.healing) return result

    result.healing = { ...serialized.healing }
    return result
}

const convertConditionsAddedFromSerialized = (
    serialized: SerializedSquaddieActionResult,
    result: SquaddieActionResult
): SquaddieActionResult => {
    if (!serialized.conditionsAdded) return result

    result.conditionsAdded = serialized.conditionsAdded.map((c) => ({ ...c }))
    return result
}

const convertDispelFromSerialized = (
    serialized: SerializedSquaddieActionResult,
    result: SquaddieActionResult
): SquaddieActionResult => {
    if (!serialized.dispel) return result

    result.dispel = {
        conditionTypes: { ...serialized.dispel.conditionTypes },
        amount: serialized.dispel.amount,
    }

    if (serialized.dispel.dispelledConditions) {
        result.dispel.dispelledConditions = new Map()
        for (const [key, value] of Object.entries(
            serialized.dispel.dispelledConditions
        )) {
            result.dispel.dispelledConditions.set(
                key as TSquaddieConditionType,
                value.map((v) => ({
                    ...v,
                })) as Omit<SquaddieCondition, TSquaddieConditionType>[]
            )
        }
    }

    return result
}

const convertTreatFromSerialized = (
    serialized: SerializedSquaddieActionResult,
    result: SquaddieActionResult
): SquaddieActionResult => {
    if (!serialized.treat) return result

    result.treat = {
        conditionTypes: { ...serialized.treat.conditionTypes },
        amount: serialized.treat.amount,
    }

    if (serialized.treat.treatedConditions) {
        result.treat.treatedConditions = new Map()
        for (const [key, value] of Object.entries(
            serialized.treat.treatedConditions
        )) {
            result.treat.treatedConditions.set(
                key as TSquaddieConditionType,
                value.map((v) => ({
                    ...v,
                })) as Omit<SquaddieCondition, TSquaddieConditionType>[]
            )
        }
    }

    return result
}

const convertMovementFromSerialized = (
    serialized: SerializedSquaddieActionResult,
    result: SquaddieActionResult
): SquaddieActionResult => {
    if (!serialized.movement) return result

    result.movement = {
        expectedPath: {
            steps: serialized.movement.expectedPath.steps.map((step) => ({
                ...step,
            })),
            movementInstruction:
                serialized.movement.expectedPath.movementInstruction?.map(
                    (instruction) => ({
                        start: { ...instruction.start },
                        end: { ...instruction.end },
                        moveType: instruction.moveType,
                    })
                ),
        },
    }
    return result
}
