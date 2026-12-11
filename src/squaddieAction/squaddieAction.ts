import { z } from "zod"
import {
    type SafeDeserializeResult,
    DataLoadService,
} from "../dataLoad/dataLoadService.js"
import {
    AttributeScore,
    type AttributeScoreType,
} from "../proficiency/attributeScore.js"
import { ActionRange, type TActionRange } from "./actionRange.js"
import {
    ActionTargetScope,
    type TActionTargetScope,
} from "./actionTargetScope.js"
import {
    CoordinateGeneratorShape,
    type TCoordinateGeneratorShape,
} from "../coordinateMap/shape.js"
import {
    DegreeOfSuccess,
    type TDegreeOfSuccess,
} from "../degreesOfSuccess/degreeOfSuccess.js"
import {
    ProficiencyType,
    type TProficiencyType,
} from "../proficiency/proficiencyLevel.js"
import type { EnumLike } from "../enum.js"
import {
    type SquaddieActionEffect,
    squaddieActionEffectSchema,
    SquaddieActionEffectService,
} from "./squaddieActionEffect.js"
import { MovementEffectType } from "./squaddieActionMovementEffect.js"

export {
    type TMovementEffectType,
    type SquaddieActionMovementEffect,
    type TeleportToActorChosenMovement,
    MovementEffectType,
} from "./squaddieActionMovementEffect.js"
export {
    type SerializedSquaddieActionEffect,
    SquaddieActionEffectService,
} from "./squaddieActionEffect.js"

export const HowToDetermineDegreeOfSuccess = {
    ACTOR_ROLLS_TO_HIT: "ACTOR_ROLLS_TO_HIT",
    TARGETS_ROLL_TO_RESIST: "TARGETS_ROLL_TO_RESIST",
    AUTOMATIC_SUCCESS: "AUTOMATIC_SUCCESS",
} as const satisfies Record<string, string>
export type THowToDetermineDegreeOfSuccess = EnumLike<
    typeof HowToDetermineDegreeOfSuccess
>

interface SquaddieActionTargeting {
    range: TActionRange
    shape: TCoordinateGeneratorShape
    affiliationRelationship: {
        self: boolean
        foe: boolean
        friend: boolean
    }
    areaOfEffectSize?: number
    aimCoordinateRequiresTarget?: boolean
    skipOverPits?: boolean
    moveThroughWalls?: boolean
}

export const DEFAULT_END_TURN_ACTION_ID = "default-end-turn"
export const DEFAULT_MOVE_ACTION_ID = "default-move"

export type ActionPointCost = number | "all"

export type DegreeOfSuccessEffects = {
    SUCCESS: SquaddieActionEffect
} & {
    [d in Exclude<TDegreeOfSuccess, "SUCCESS">]?: SquaddieActionEffect
}

export interface MultipleAttackPenalty {
    applies: boolean
    contribution: number
}

export interface SquaddieAction {
    id: string
    attribute: AttributeScoreType
    degreesOfSuccess: TDegreeOfSuccess[]
    targeting: SquaddieActionTargeting
    proficiency: TProficiencyType
    howToDetermineDegreeOfSuccess: THowToDetermineDegreeOfSuccess
    multipleAttackPenalty: MultipleAttackPenalty
    effectOnActor: DegreeOfSuccessEffects
    effectOnTarget?: DegreeOfSuccessEffects
    cooldownTurns?: number
    usesPerTurn?: number
    usesPerMission?: number
}

const AIM_COORDINATE_REQUIRES_TARGET_BY_DEFAULT = true

const WEAPON_PROFICIENCY_TYPES: ReadonlySet<TProficiencyType> = new Set([
    ProficiencyType.WEAPON_NATURAL,
    ProficiencyType.WEAPON_SIMPLE,
    ProficiencyType.WEAPON_MARTIAL,
])

const degreeOfSuccessEffectsSchema = z.object({
    SUCCESS: squaddieActionEffectSchema,
    CRITICAL: squaddieActionEffectSchema.optional(),
    FAILURE: squaddieActionEffectSchema.optional(),
    BOTCH: squaddieActionEffectSchema.optional(),
})

type SerializedDegreeOfSuccessEffects = z.infer<
    typeof degreeOfSuccessEffectsSchema
>

const ACTOR_CHOSEN_MOVE_WITHOUT_PATH_COST_MESSAGE =
    "an ACTOR_CHOSEN move must set actionPoints.additional.movementPathActionPointCost to true; use ACTOR_CHOSEN_SPECIAL_TRAVERSAL for a fixed-range move"

const findDegreesWithActorChosenMoveWithoutPathCost = (
    effects: SerializedDegreeOfSuccessEffects | DegreeOfSuccessEffects
): TDegreeOfSuccess[] =>
    Object.values(DegreeOfSuccess).filter((degree) => {
        const effect = effects[degree]
        return (
            effect != undefined &&
            SquaddieActionEffectService.isActorChosenMoveWithoutPathCost(effect)
        )
    })

const actorDegreeOfSuccessEffectsSchema =
    degreeOfSuccessEffectsSchema.superRefine((effects, context) => {
        for (const degree of findDegreesWithActorChosenMoveWithoutPathCost(
            effects
        )) {
            context.addIssue({
                code: "custom",
                path: [degree, "movement"],
                message: ACTOR_CHOSEN_MOVE_WITHOUT_PATH_COST_MESSAGE,
            })
        }
    })

const findDegreesOfSuccessProblems = ({
    degreesOfSuccess,
    howToDetermineDegreeOfSuccess,
}: Pick<
    SquaddieAction,
    "degreesOfSuccess" | "howToDetermineDegreeOfSuccess"
>): string[] => {
    const problems: string[] = []
    if (!degreesOfSuccess.includes(DegreeOfSuccess.SUCCESS)) {
        problems.push("degreesOfSuccess must include SUCCESS")
    }
    const listsOnlySuccess = degreesOfSuccess.every(
        (degree) => degree === DegreeOfSuccess.SUCCESS
    )
    if (
        howToDetermineDegreeOfSuccess ===
            HowToDetermineDegreeOfSuccess.AUTOMATIC_SUCCESS &&
        !listsOnlySuccess
    ) {
        problems.push(
            `an ${HowToDetermineDegreeOfSuccess.AUTOMATIC_SUCCESS} action can only list SUCCESS in degreesOfSuccess`
        )
    }
    return problems
}

export const squaddieActionSchema = z
    .object({
        id: z.string().min(1),
        attribute: z.enum(AttributeScore),
        degreesOfSuccess: z.array(z.enum(DegreeOfSuccess)),
        targeting: z.object({
            range: z.enum(ActionRange),
            shape: z.enum(CoordinateGeneratorShape),
            affiliationRelationship: z.object({
                self: z.boolean(),
                foe: z.boolean(),
                friend: z.boolean(),
            }),
            areaOfEffectSize: z.number().optional(),
            aimCoordinateRequiresTarget: z.boolean().optional(),
            skipOverPits: z.boolean().optional(),
            moveThroughWalls: z.boolean().optional(),
        }),
        proficiency: z.enum(ProficiencyType),
        howToDetermineDegreeOfSuccess: z.enum(HowToDetermineDegreeOfSuccess),
        multipleAttackPenalty: z.object({
            applies: z.boolean(),
            contribution: z.number(),
        }),
        effectOnActor: actorDegreeOfSuccessEffectsSchema,
        effectOnTarget: degreeOfSuccessEffectsSchema.optional(),
        cooldownTurns: z.number().int().min(1).optional(),
        usesPerTurn: z.number().int().min(1).optional(),
        usesPerMission: z.number().int().min(1).optional(),
    })
    .superRefine((action, context) => {
        for (const problem of findDegreesOfSuccessProblems(action)) {
            context.addIssue({
                code: "custom",
                path: ["degreesOfSuccess"],
                message: problem,
            })
        }
    })

export type SerializedSquaddieAction = z.infer<typeof squaddieActionSchema>

const serializeDegreeOfSuccessEffects = (
    effects: DegreeOfSuccessEffects
): SerializedDegreeOfSuccessEffects => {
    const result: SerializedDegreeOfSuccessEffects = {
        SUCCESS: SquaddieActionEffectService.serialize(effects.SUCCESS),
    }
    if (effects.CRITICAL != undefined)
        result.CRITICAL = SquaddieActionEffectService.serialize(
            effects.CRITICAL
        )
    if (effects.FAILURE != undefined)
        result.FAILURE = SquaddieActionEffectService.serialize(effects.FAILURE)
    if (effects.BOTCH != undefined)
        result.BOTCH = SquaddieActionEffectService.serialize(effects.BOTCH)
    return result
}

const serializeSquaddieAction = (
    action: SquaddieAction
): SerializedSquaddieAction => ({
    id: action.id,
    attribute: action.attribute,
    degreesOfSuccess: [...action.degreesOfSuccess],
    targeting: {
        ...action.targeting,
        affiliationRelationship: {
            ...action.targeting.affiliationRelationship,
        },
    },
    proficiency: action.proficiency,
    howToDetermineDegreeOfSuccess: action.howToDetermineDegreeOfSuccess,
    multipleAttackPenalty: { ...action.multipleAttackPenalty },
    effectOnActor: serializeDegreeOfSuccessEffects(action.effectOnActor),
    effectOnTarget:
        action.effectOnTarget == undefined
            ? undefined
            : serializeDegreeOfSuccessEffects(action.effectOnTarget),
    cooldownTurns: action.cooldownTurns,
    usesPerTurn: action.usesPerTurn,
    usesPerMission: action.usesPerMission,
})

const throwIfActorChosenMoveHasNoPathCost = ({
    id,
    effectOnActor,
}: Pick<SquaddieAction, "id" | "effectOnActor">): void => {
    const degrees = findDegreesWithActorChosenMoveWithoutPathCost(effectOnActor)
    if (degrees.length > 0) {
        throw new Error(
            `[SquaddieActionService.new]: action ${id} effectOnActor ${degrees.join(", ")}: ${ACTOR_CHOSEN_MOVE_WITHOUT_PATH_COST_MESSAGE}`
        )
    }
}

const throwIfDegreesOfSuccessAreInvalid = (
    squaddieAction: SquaddieAction
): void => {
    const problems = findDegreesOfSuccessProblems(squaddieAction)
    if (problems.length > 0) {
        throw new Error(
            `[SquaddieActionService.new]: action ${squaddieAction.id}: ${problems.join("; ")}`
        )
    }
}

export const SquaddieActionService = {
    new: ({
        id,
        attribute,
        degreesOfSuccess,
        targeting,
        proficiency,
        range,
        shape,
        affiliationRelationship,
        areaOfEffectSize,
        aimCoordinateRequiresTarget,
        skipOverPits,
        moveThroughWalls,
        effectOnActor,
        effectOnTarget,
        howToDetermineDegreeOfSuccess,
        multipleAttackPenalty,
        cooldownTurns,
        usesPerTurn,
        usesPerMission,
    }: Omit<Partial<SquaddieAction>, "multipleAttackPenalty"> &
        Pick<SquaddieAction, "id" | "effectOnActor"> &
        Partial<SquaddieActionTargeting> & {
            multipleAttackPenalty?: Partial<MultipleAttackPenalty>
        }): SquaddieAction => {
        if (
            cooldownTurns != undefined &&
            (!Number.isInteger(cooldownTurns) || cooldownTurns < 1)
        ) {
            throw new Error(
                `[SquaddieActionService.new]: cooldownTurns must be positive integer, got ${cooldownTurns}`
            )
        }
        if (
            usesPerTurn != undefined &&
            (!Number.isInteger(usesPerTurn) || usesPerTurn < 1)
        ) {
            throw new Error(
                `[SquaddieActionService.new]: usesPerTurn must be a positive integer, got ${usesPerTurn}`
            )
        }
        if (
            usesPerMission != undefined &&
            (!Number.isInteger(usesPerMission) || usesPerMission < 1)
        ) {
            throw new Error(
                `[SquaddieActionService.new]: usesPerMission must be a positive integer, got ${usesPerMission}`
            )
        }
        throwIfActorChosenMoveHasNoPathCost({ id, effectOnActor })
        const resolvedProficiency = proficiency ?? ProficiencyType.UNKNOWN
        const isWeapon = WEAPON_PROFICIENCY_TYPES.has(resolvedProficiency)
        const resolvedMultipleAttackPenalty: MultipleAttackPenalty = {
            applies: multipleAttackPenalty?.applies ?? isWeapon,
            contribution:
                multipleAttackPenalty?.contribution ?? (isWeapon ? 1 : 0),
        }
        const squaddieAction: SquaddieAction = {
            id,
            attribute: attribute ?? AttributeScore.BODY,
            degreesOfSuccess:
                degreesOfSuccess ??
                (effectOnTarget
                    ? (Object.keys(effectOnTarget) as TDegreeOfSuccess[])
                    : [DegreeOfSuccess.SUCCESS]),
            proficiency: resolvedProficiency,
            targeting: targeting ?? {
                range: range ?? ActionRange.MELEE,
                shape: shape ?? CoordinateGeneratorShape.BLOOM,
                affiliationRelationship: affiliationRelationship ?? {
                    self: false,
                    foe: true,
                    friend: false,
                },
                areaOfEffectSize: areaOfEffectSize ?? 0,
                aimCoordinateRequiresTarget:
                    aimCoordinateRequiresTarget ??
                    AIM_COORDINATE_REQUIRES_TARGET_BY_DEFAULT,
                skipOverPits: skipOverPits ?? true,
                moveThroughWalls: moveThroughWalls ?? false,
            },
            howToDetermineDegreeOfSuccess:
                howToDetermineDegreeOfSuccess ??
                HowToDetermineDegreeOfSuccess.ACTOR_ROLLS_TO_HIT,
            multipleAttackPenalty: resolvedMultipleAttackPenalty,
            effectOnActor,
            effectOnTarget,
            cooldownTurns,
            usesPerTurn,
            usesPerMission,
        }
        throwIfDegreesOfSuccessAreInvalid(squaddieAction)
        return squaddieAction
    },
    defaultEndTurn: (): SquaddieAction => {
        return SquaddieActionService.new({
            id: DEFAULT_END_TURN_ACTION_ID,
            howToDetermineDegreeOfSuccess:
                HowToDetermineDegreeOfSuccess.AUTOMATIC_SUCCESS,
            affiliationRelationship: {
                self: true,
                foe: false,
                friend: false,
            },
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {
                    actionPoints: {
                        spent: "all",
                    },
                },
            },
            range: ActionRange.SELF,
        })
    },
    defaultMove: (): SquaddieAction => {
        return SquaddieActionService.new({
            id: DEFAULT_MOVE_ACTION_ID,
            howToDetermineDegreeOfSuccess:
                HowToDetermineDegreeOfSuccess.AUTOMATIC_SUCCESS,
            affiliationRelationship: {
                self: true,
                foe: false,
                friend: false,
            },
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {
                    actionPoints: {
                        spent: 0,
                        additional: {
                            movementPathActionPointCost: true,
                        },
                    },
                    movement: {
                        movementType: MovementEffectType.ACTOR_CHOSEN,
                    },
                },
            },
        })
    },
    defaultActions: (): SquaddieAction[] => [
        SquaddieActionService.defaultMove(),
        SquaddieActionService.defaultEndTurn(),
    ],
    serialize: (action: SquaddieAction): SerializedSquaddieAction =>
        serializeSquaddieAction(action),
    safeDeserialize: (data: unknown): SafeDeserializeResult<SquaddieAction> =>
        DataLoadService.safeDeserializeWithSchema({
            schema: squaddieActionSchema,
            data,
            build: (serialized) => serialized as SquaddieAction,
        }),
    deserialize: (data: unknown): SquaddieAction =>
        DataLoadService.valueOrThrow({
            result: SquaddieActionService.safeDeserialize(data),
            callerName: "SquaddieActionService.deserialize",
        }),
    isAttackAction: (action: SquaddieAction): boolean => {
        if (!action.targeting.affiliationRelationship.foe) return false

        return Object.values(action.effectOnTarget ?? {})
            .filter((effect) => effect != undefined)
            .some(
                (effect) =>
                    effect.damage != undefined ||
                    SquaddieActionEffectService.hinders(effect)
            )
    },
    aimCoordinateRequiresTarget: (squaddieAction: SquaddieAction): boolean =>
        squaddieAction.targeting.aimCoordinateRequiresTarget ??
        AIM_COORDINATE_REQUIRES_TARGET_BY_DEFAULT,
    actionPointCostDependsOnMovementPath: (
        squaddieAction: SquaddieAction
    ): boolean =>
        squaddieAction.effectOnActor.SUCCESS?.actionPoints?.additional
            ?.movementPathActionPointCost === true,
    coversArea: (squaddieAction: SquaddieAction): boolean => {
        const hasPositiveAreaOfEffectSize =
            (squaddieAction.targeting.areaOfEffectSize ?? 0) > 0
        const isDirectionalShape =
            squaddieAction.targeting.shape === CoordinateGeneratorShape.LINE ||
            squaddieAction.targeting.shape === CoordinateGeneratorShape.CONE
        return hasPositiveAreaOfEffectSize || isDirectionalShape
    },
    getTargetScope: (squaddieAction: SquaddieAction): TActionTargetScope => {
        if (SquaddieActionService.coversArea(squaddieAction))
            return ActionTargetScope.AREA

        const { foe, friend } = squaddieAction.targeting.affiliationRelationship
        if (
            squaddieAction.targeting.range === ActionRange.SELF ||
            (!foe && !friend)
        )
            return ActionTargetScope.SELF

        return ActionTargetScope.SINGLE
    },
    getRequiredDecisions: (
        action: SquaddieAction
    ): {
        requiresSpecificTarget: boolean
        requiresAimCoordinate: boolean
        requiresTargetDestination: boolean
        actorIsAimCoordinate: boolean
    } => {
        const targetsFoeOrFriend =
            action.targeting.affiliationRelationship.foe ||
            action.targeting.affiliationRelationship.friend

        const aimCoordinateRequiresTarget =
            SquaddieActionService.aimCoordinateRequiresTarget(action)

        const isAoe = SquaddieActionService.coversArea(action)

        const actorNeedsDestination =
            action.effectOnActor.SUCCESS?.movement?.movementType ===
            MovementEffectType.ACTOR_CHOSEN_SPECIAL_TRAVERSAL

        const targetNeedsDestination = Object.values(
            action.effectOnTarget ?? {}
        ).some(
            (effect) =>
                effect?.movement?.movementType ===
                    MovementEffectType.TELEPORT_TO_ACTOR_CHOSEN &&
                effect.movement.destinationRange !== ActionRange.SELF
        )

        const requiresAimCoordinate =
            (!aimCoordinateRequiresTarget && targetsFoeOrFriend) ||
            (isAoe && !aimCoordinateRequiresTarget)

        const actorIsAimCoordinate =
            requiresAimCoordinate && action.targeting.range === ActionRange.SELF

        return {
            requiresSpecificTarget:
                (aimCoordinateRequiresTarget && targetsFoeOrFriend) ||
                (isAoe && aimCoordinateRequiresTarget),
            requiresAimCoordinate,
            requiresTargetDestination:
                actorNeedsDestination || targetNeedsDestination,
            actorIsAimCoordinate,
        }
    },
}
