import type { BattleSquaddieId } from "../squaddie/inBattle/battleSquaddieId.js"
import type { SquaddieActionDecisions } from "../squaddieAction/calculate/result/squaddieActionResultCalculator.js"

export interface ReadiedAction {
    actor: BattleSquaddieId
    targets: BattleSquaddieId[]
    action: {
        id: string
        decisions?: SquaddieActionDecisions
    }
}

export type SerializedReadiedAction = ReadiedAction

export const ReadiedActionService = {
    new: ({ actor, targets, action }: ReadiedAction): ReadiedAction => {
        return {
            actor: { ...actor },
            action: {
                id: action.id,
                decisions: { ...action.decisions },
            },
            targets: targets.map((t) => ({ ...t })),
        }
    },
    serialize: (readiedAction: ReadiedAction): SerializedReadiedAction => {
        return ReadiedActionService.new(readiedAction)
    },
    deserialize: (
        serialized: SerializedReadiedAction
    ): SerializedReadiedAction => {
        return ReadiedActionService.new(serialized)
    },
}
