import {
    DegreeOfSuccess,
    DegreeOfSuccessService,
    type TDegreeOfSuccess,
} from "../../degreesOfSuccess/degreeOfSuccess.js"

const DIE_FACES = [1, 2, 3, 4, 5, 6]

export const ProbabilityLookup = {
    calculateChanceOfDegreeOfSuccessBasedOnSuccessBonus: (
        modifierTotal: number
    ): Map<TDegreeOfSuccess, number> =>
        countEachDegreeAcrossEveryRollOfTwoDice(modifierTotal),
}

const countEachDegreeAcrossEveryRollOfTwoDice = (
    modifierTotal: number
): Map<TDegreeOfSuccess, number> => {
    const chances = new Map<TDegreeOfSuccess, number>(
        Object.values(DegreeOfSuccess).map((degree) => [degree, 0])
    )
    for (const firstDie of DIE_FACES) {
        for (const secondDie of DIE_FACES) {
            const degree = DegreeOfSuccessService.getDegreeForRoll({
                dice: [firstDie, secondDie],
                modifier: modifierTotal,
            })
            chances.set(degree, chances.get(degree)! + 1)
        }
    }
    return chances
}
