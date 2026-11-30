import { describe, expect, it } from "vitest"
import {
    DegreeOfSuccess,
    DegreeOfSuccessService,
    type TDegreeOfSuccess,
} from "./degreeOfSuccess.js"

describe("DegreeOfSuccessService.getNearestSupportedDegree", () => {
    const allDegrees: TDegreeOfSuccess[] = [
        DegreeOfSuccess.CRITICAL,
        DegreeOfSuccess.SUCCESS,
        DegreeOfSuccess.FAILURE,
        DegreeOfSuccess.BOTCH,
    ]

    describe("when the action supports the degree", () => {
        it.each(allDegrees)("keeps %s", (degree) => {
            expect(
                DegreeOfSuccessService.getNearestSupportedDegree({
                    degree,
                    supportedDegrees: allDegrees,
                })
            ).toBe(degree)
        })
    })

    describe("when the action cannot critically succeed", () => {
        it("turns a Critical into a Success", () => {
            expect(
                DegreeOfSuccessService.getNearestSupportedDegree({
                    degree: DegreeOfSuccess.CRITICAL,
                    supportedDegrees: [
                        DegreeOfSuccess.SUCCESS,
                        DegreeOfSuccess.FAILURE,
                    ],
                })
            ).toBe(DegreeOfSuccess.SUCCESS)
        })
    })

    describe("when the action cannot botch but can fail", () => {
        it("turns a Botch into a Failure", () => {
            expect(
                DegreeOfSuccessService.getNearestSupportedDegree({
                    degree: DegreeOfSuccess.BOTCH,
                    supportedDegrees: [
                        DegreeOfSuccess.SUCCESS,
                        DegreeOfSuccess.FAILURE,
                    ],
                })
            ).toBe(DegreeOfSuccess.FAILURE)
        })
    })

    describe("when the action can neither fail nor botch", () => {
        it.each([DegreeOfSuccess.FAILURE, DegreeOfSuccess.BOTCH])(
            "turns a %s into a Success",
            (degree) => {
                expect(
                    DegreeOfSuccessService.getNearestSupportedDegree({
                        degree,
                        supportedDegrees: [DegreeOfSuccess.SUCCESS],
                    })
                ).toBe(DegreeOfSuccess.SUCCESS)
            }
        )
    })

    describe("when the action can botch but cannot fail", () => {
        it("turns a Failure into a Success", () => {
            expect(
                DegreeOfSuccessService.getNearestSupportedDegree({
                    degree: DegreeOfSuccess.FAILURE,
                    supportedDegrees: [
                        DegreeOfSuccess.SUCCESS,
                        DegreeOfSuccess.BOTCH,
                    ],
                })
            ).toBe(DegreeOfSuccess.SUCCESS)
        })
    })
})
