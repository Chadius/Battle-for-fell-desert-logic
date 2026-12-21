import { z } from "zod"
import type { EnumLike } from "../../enum.js"
import type { OffsetCoordinate } from "../offsetCoordinate.js"

export const CoordinateMovePathMoveType = {
    START: "START",
    WALK: "WALK",
    JUMP: "JUMP",
    PHASE: "PHASE",
    END: "END",
} as const satisfies Record<string, string>
export type TCoordinateMovePathMoveType = EnumLike<
    typeof CoordinateMovePathMoveType
>

export interface CoordinateMovePathStep extends OffsetCoordinate {
    moveType: TCoordinateMovePathMoveType
    moveCost: number
}

export interface CoordinateMovePath {
    steps: CoordinateMovePathStep[]
}

const coordinateMovePathStepSchema = z.object({
    row: z.number(),
    col: z.number(),
    moveType: z.enum(CoordinateMovePathMoveType),
    moveCost: z.number(),
})

export const coordinateMovePathSchema = z.object({
    steps: z.array(coordinateMovePathStepSchema),
})

export const CoordinateMovePathService = {
    new: ({
        steps,
    }: {
        steps: CoordinateMovePathStep[]
    }): CoordinateMovePath => {
        if (steps.length <= 0)
            throw new Error(
                "[CoordinateMovePathService.new]: coordinates must have at least 1 coordinate"
            )
        return {
            steps: steps.map((c) => cloneStep(c)),
        }
    },
    getNumberOfCoordinates: (path: CoordinateMovePath): number => {
        throwIfPathIsUndefined(path, "getNumberOfCoordinates")
        return path.steps.length
    },
    getTotalMoveCost: (path: CoordinateMovePath): number => {
        throwIfPathIsUndefined(path, "getTotalMoveCost")
        let totalMoveCost = 0
        for (const [index, step] of path.steps.entries()) {
            if (index == 0) continue
            totalMoveCost += step.moveCost
        }
        return totalMoveCost
    },
    getStartCoordinate: (path: CoordinateMovePath): CoordinateMovePathStep => {
        throwIfPathIsUndefined(path, "getStartCoordinate")
        return path.steps[0]
    },
    getEndCoordinate: (path: CoordinateMovePath): CoordinateMovePathStep => {
        throwIfPathIsUndefined(path, "getEndCoordinate")
        return path.steps.at(-1)!
    },
}

const throwIfPathIsUndefined = (path: CoordinateMovePath, callName: string) => {
    if (path == undefined)
        throw new Error(
            `[CoordinateMovePathService.${callName}]: Path must be defined`
        )
}

const cloneStep = (
    original: CoordinateMovePathStep
): CoordinateMovePathStep => {
    return {
        row: original.row,
        col: original.col,
        moveType: original.moveType,
        moveCost: original.moveCost,
    }
}
