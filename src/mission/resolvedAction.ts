import {
    type SerializedTargetResult,
    type TargetResult,
    TargetResultService,
} from "../squaddieAction/calculate/result/targetResult.js"

export interface ResolvedAction {
    actionId: string
    actorRoll?: [number, number]
    actorSquaddieKey: string
    targetResults: { [squaddieKey: string]: TargetResult }
}

export interface SerializedResolvedAction {
    actionId: string
    actorRoll?: [number, number]
    actorSquaddieKey: string
    targetResults: { [squaddieKey: string]: SerializedTargetResult }
}

export const ResolvedActionService = {
    new: ({
        actionId,
        actorRoll,
        actorSquaddieKey,
        targetResults,
    }: {
        actionId: string
        actorRoll?: [number, number]
        actorSquaddieKey: string
        targetResults: { [_: string]: TargetResult }
    }): ResolvedAction => {
        return {
            actionId,
            actorRoll,
            actorSquaddieKey,
            targetResults,
        }
    },
    serialize: (resolvedAction: ResolvedAction): SerializedResolvedAction => {
        const serializedTargetResults: {
            [squaddieKey: string]: SerializedTargetResult
        } = {}

        for (const [key, targetResult] of Object.entries(
            resolvedAction.targetResults
        )) {
            serializedTargetResults[key] =
                TargetResultService.serialize(targetResult)
        }

        return {
            actionId: resolvedAction.actionId,
            actorRoll: resolvedAction.actorRoll,
            actorSquaddieKey: resolvedAction.actorSquaddieKey,
            targetResults: serializedTargetResults,
        }
    },

    deserialize: (serializable: SerializedResolvedAction): ResolvedAction => {
        const targetResults: { [squaddieKey: string]: TargetResult } = {}

        for (const [key, serializedTargetResult] of Object.entries(
            serializable.targetResults
        )) {
            targetResults[key] = TargetResultService.deserialize(
                serializedTargetResult
            )
        }

        return ResolvedActionService.new({
            actionId: serializable.actionId,
            actorRoll: serializable.actorRoll,
            actorSquaddieKey: serializable.actorSquaddieKey,
            targetResults,
        })
    },
}
