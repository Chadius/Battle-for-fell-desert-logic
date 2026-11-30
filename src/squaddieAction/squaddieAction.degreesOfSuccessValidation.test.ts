import { describe, expect, it } from "vitest"
import {
    HowToDetermineDegreeOfSuccess,
    SquaddieActionService,
} from "./squaddieAction.js"
import { DegreeOfSuccess } from "../degreesOfSuccess/degreeOfSuccess.js"

describe("SquaddieAction degreesOfSuccess validation", () => {
    const validRolledAction = () =>
        SquaddieActionService.serialize(
            SquaddieActionService.new({
                id: "rolled",
                degreesOfSuccess: [
                    DegreeOfSuccess.SUCCESS,
                    DegreeOfSuccess.FAILURE,
                ],
                effectOnActor: { [DegreeOfSuccess.SUCCESS]: {} },
            })
        )

    describe("when an action cannot succeed", () => {
        it("is rejected when created", () => {
            expect(() =>
                SquaddieActionService.new({
                    id: "never-succeeds",
                    degreesOfSuccess: [
                        DegreeOfSuccess.CRITICAL,
                        DegreeOfSuccess.FAILURE,
                    ],
                    effectOnActor: { [DegreeOfSuccess.SUCCESS]: {} },
                })
            ).toThrow("SUCCESS")
        })

        it("is rejected when loaded", () => {
            expect(() =>
                SquaddieActionService.deserialize({
                    ...validRolledAction(),
                    degreesOfSuccess: [DegreeOfSuccess.FAILURE],
                })
            ).toThrow("SUCCESS")
        })
    })

    describe("when an automatic success lists a degree other than Success", () => {
        it("is rejected when created", () => {
            expect(() =>
                SquaddieActionService.new({
                    id: "shield-that-can-fail",
                    howToDetermineDegreeOfSuccess:
                        HowToDetermineDegreeOfSuccess.AUTOMATIC_SUCCESS,
                    degreesOfSuccess: [
                        DegreeOfSuccess.SUCCESS,
                        DegreeOfSuccess.FAILURE,
                    ],
                    effectOnActor: { [DegreeOfSuccess.SUCCESS]: {} },
                })
            ).toThrow(HowToDetermineDegreeOfSuccess.AUTOMATIC_SUCCESS)
        })

        it("is rejected when loaded", () => {
            expect(() =>
                SquaddieActionService.deserialize({
                    ...validRolledAction(),
                    howToDetermineDegreeOfSuccess:
                        HowToDetermineDegreeOfSuccess.AUTOMATIC_SUCCESS,
                })
            ).toThrow(HowToDetermineDegreeOfSuccess.AUTOMATIC_SUCCESS)
        })
    })

    describe("when an automatic success lists only Success", () => {
        it("is accepted", () => {
            expect(
                SquaddieActionService.new({
                    id: "shield",
                    howToDetermineDegreeOfSuccess:
                        HowToDetermineDegreeOfSuccess.AUTOMATIC_SUCCESS,
                    degreesOfSuccess: [DegreeOfSuccess.SUCCESS],
                    effectOnActor: { [DegreeOfSuccess.SUCCESS]: {} },
                }).degreesOfSuccess
            ).toEqual([DegreeOfSuccess.SUCCESS])
        })
    })
})
