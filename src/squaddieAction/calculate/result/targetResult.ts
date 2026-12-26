import type { TDegreeOfSuccess } from "../../../degreesOfSuccess/degreeOfSuccess.js"
import {
    type SerializedSquaddieChange,
    type SquaddieChange,
    SquaddieChangeService,
} from "./squaddieChange.js"

export interface TargetResult {
    degreeOfSuccess: TDegreeOfSuccess
    squaddieChanges: SquaddieChange[]
    targetRoll?: [number, number]
}

export interface SerializedTargetResult {
    degreeOfSuccess: TDegreeOfSuccess
    squaddieChanges: SerializedSquaddieChange[]
    targetRoll?: [number, number]
}

export const TargetResultService = {
    new: ({
        degreeOfSuccess,
        squaddieChanges,
        targetRoll,
    }: {
        degreeOfSuccess: TDegreeOfSuccess
        squaddieChanges: SquaddieChange[]
        targetRoll?: [number, number]
    }): TargetResult => {
        return {
            degreeOfSuccess,
            squaddieChanges,
            targetRoll,
        }
    },
    serialize: (targetResult: TargetResult): SerializedTargetResult => {
        return {
            degreeOfSuccess: targetResult.degreeOfSuccess,
            squaddieChanges: targetResult.squaddieChanges.map(
                (squaddieChange) =>
                    SquaddieChangeService.serialize(squaddieChange)
            ),
            targetRoll: targetResult.targetRoll,
        }
    },

    deserialize: (serializable: SerializedTargetResult): TargetResult => {
        return {
            degreeOfSuccess: serializable.degreeOfSuccess,
            squaddieChanges: serializable.squaddieChanges.map(
                (squaddieChange) =>
                    SquaddieChangeService.deserialize(squaddieChange)
            ),
            targetRoll: serializable.targetRoll,
        }
    },
}
