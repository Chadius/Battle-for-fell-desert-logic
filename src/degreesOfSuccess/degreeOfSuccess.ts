import type { EnumLike } from "../enum.js"

export const DegreeOfSuccess = {
    SUCCESS: "SUCCESS",
    FAILURE: "FAILURE",
    CRITICAL: "CRITICAL",
    BOTCH: "BOTCH",
} as const satisfies Record<string, string>
export type TDegreeOfSuccess = EnumLike<typeof DegreeOfSuccess>

export const DegreeOfSuccessService = {
    getDegreeForRoll: ({
        dice,
        modifier,
    }: {
        dice: [number, number]
        modifier: number
    }): TDegreeOfSuccess => getDegreeForRoll(dice, modifier),
    getNearestSupportedDegree: ({
        degree,
        supportedDegrees,
    }: {
        degree: TDegreeOfSuccess
        supportedDegrees: readonly TDegreeOfSuccess[]
    }): TDegreeOfSuccess => getNearestSupportedDegree(degree, supportedDegrees),
}

const DIE_MAXIMUM = 6
const DIE_MINIMUM = 1
const CRITICAL_MINIMUM_VALUE = 6
const SUCCESS_MINIMUM_VALUE = 0
const BOTCH_MAXIMUM_VALUE = -6

const getDegreeForRoll = (
    dice: [number, number],
    modifier: number
): TDegreeOfSuccess => {
    const degree = getDegreeForValue(dice[0] + dice[1] + modifier)
    if (dice.every((die) => die === DIE_MAXIMUM)) return increaseDegree(degree)
    if (dice.every((die) => die === DIE_MINIMUM)) return decreaseDegree(degree)
    return degree
}

const getDegreeForValue = (value: number): TDegreeOfSuccess => {
    if (value >= CRITICAL_MINIMUM_VALUE) return DegreeOfSuccess.CRITICAL
    if (value >= SUCCESS_MINIMUM_VALUE) return DegreeOfSuccess.SUCCESS
    if (value > BOTCH_MAXIMUM_VALUE) return DegreeOfSuccess.FAILURE
    return DegreeOfSuccess.BOTCH
}

const DEGREES_FROM_WORST_TO_BEST: TDegreeOfSuccess[] = [
    DegreeOfSuccess.BOTCH,
    DegreeOfSuccess.FAILURE,
    DegreeOfSuccess.SUCCESS,
    DegreeOfSuccess.CRITICAL,
]

const increaseDegree = (degree: TDegreeOfSuccess): TDegreeOfSuccess =>
    DEGREES_FROM_WORST_TO_BEST[
        Math.min(
            DEGREES_FROM_WORST_TO_BEST.indexOf(degree) + 1,
            DEGREES_FROM_WORST_TO_BEST.length - 1
        )
    ]

const decreaseDegree = (degree: TDegreeOfSuccess): TDegreeOfSuccess =>
    DEGREES_FROM_WORST_TO_BEST[
        Math.max(DEGREES_FROM_WORST_TO_BEST.indexOf(degree) - 1, 0)
    ]

const getNearestSupportedDegree = (
    degree: TDegreeOfSuccess,
    supportedDegrees: readonly TDegreeOfSuccess[]
): TDegreeOfSuccess => {
    if (supportedDegrees.includes(degree)) return degree
    if (
        degree === DegreeOfSuccess.BOTCH &&
        supportedDegrees.includes(DegreeOfSuccess.FAILURE)
    )
        return DegreeOfSuccess.FAILURE
    return DegreeOfSuccess.SUCCESS
}
