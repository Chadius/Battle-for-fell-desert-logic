import { describe, expect, it } from "vitest"
import { DegreeOfSuccess, DegreeOfSuccessService } from "./degreeOfSuccess.js"

describe("DegreeOfSuccessService.getDegreeForRoll", () => {
    const ordinaryDiceTotalingFive: [number, number] = [2, 3]

    describe("when the dice are neither double sixes nor double ones", () => {
        it.each([
            { value: 6, expectedDegree: DegreeOfSuccess.CRITICAL },
            { value: 5, expectedDegree: DegreeOfSuccess.SUCCESS },
            { value: 0, expectedDegree: DegreeOfSuccess.SUCCESS },
            { value: -1, expectedDegree: DegreeOfSuccess.FAILURE },
            { value: -5, expectedDegree: DegreeOfSuccess.FAILURE },
            { value: -6, expectedDegree: DegreeOfSuccess.BOTCH },
        ])(
            "a roll plus modifier of $value is a $expectedDegree",
            ({ value, expectedDegree }) => {
                expect(
                    DegreeOfSuccessService.getDegreeForRoll({
                        dice: ordinaryDiceTotalingFive,
                        modifier: value - 5,
                    })
                ).toBe(expectedDegree)
            }
        )
    })

    describe("when the dice are double sixes", () => {
        it("raises a Botch to a Failure", () => {
            expect(
                DegreeOfSuccessService.getDegreeForRoll({
                    dice: [6, 6],
                    modifier: -18,
                })
            ).toBe(DegreeOfSuccess.FAILURE)
        })

        it("keeps a Critical a Critical", () => {
            expect(
                DegreeOfSuccessService.getDegreeForRoll({
                    dice: [6, 6],
                    modifier: 0,
                })
            ).toBe(DegreeOfSuccess.CRITICAL)
        })
    })

    describe("when the dice are double ones", () => {
        it("lowers a Critical to a Success", () => {
            expect(
                DegreeOfSuccessService.getDegreeForRoll({
                    dice: [1, 1],
                    modifier: 4,
                })
            ).toBe(DegreeOfSuccess.SUCCESS)
        })

        it("keeps a Botch a Botch", () => {
            expect(
                DegreeOfSuccessService.getDegreeForRoll({
                    dice: [1, 1],
                    modifier: -8,
                })
            ).toBe(DegreeOfSuccess.BOTCH)
        })
    })
})
