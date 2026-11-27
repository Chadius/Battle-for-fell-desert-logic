import type { BattleSquaddieId } from "../squaddie/inBattle/battleSquaddieId.js"
import type { TSquaddieRole } from "./roles.js"
import type { TSquaddieAffiliation } from "../affiliation/affiliation.js"

export interface Squad {
    id: string
    affiliation: TSquaddieAffiliation
    squaddies: Map<string, Map<number, TSquaddieRole>>
}

export const SquadService = {
    new: ({
        id,
        affiliation,
        squaddies,
    }: Partial<Squad> & Omit<Squad, "squaddies">): Squad => {
        return {
            id,
            affiliation,
            squaddies: squaddies ?? new Map(),
        }
    },

    addOrUpdateSquaddie: ({
        squad,
        battleSquaddieId,
        role,
    }: {
        squad: Squad
        battleSquaddieId: BattleSquaddieId
        role: TSquaddieRole
    }): Squad => {
        throwIfSquadIsUndefined(squad, "addOrUpdateSquaddie")
        const { inBattleSquaddieId, outOfBattleSquaddieId } = battleSquaddieId
        const newSquad = clone(squad)
        if (!newSquad.squaddies.has(outOfBattleSquaddieId)) {
            newSquad.squaddies.set(outOfBattleSquaddieId, new Map())
        }
        newSquad.squaddies
            .get(outOfBattleSquaddieId)
            ?.set(inBattleSquaddieId, role)
        return newSquad
    },

    removeSquaddie: ({
        squad,
        battleSquaddieId,
    }: {
        squad: Squad
        battleSquaddieId: BattleSquaddieId
    }): Squad => {
        throwIfSquadIsUndefined(squad, "removeSquaddie")
        const { inBattleSquaddieId, outOfBattleSquaddieId } = battleSquaddieId
        const newSquad = clone(squad)

        if (newSquad.squaddies.has(outOfBattleSquaddieId)) {
            newSquad.squaddies
                .get(outOfBattleSquaddieId)
                ?.delete(inBattleSquaddieId)

            if (newSquad.squaddies.get(outOfBattleSquaddieId)?.size == 0) {
                newSquad.squaddies.delete(outOfBattleSquaddieId)
            }
        }

        return newSquad
    },

    getSquaddieRole: ({
        squad,
        battleSquaddieId,
    }: {
        squad: Squad
        battleSquaddieId: BattleSquaddieId
    }): TSquaddieRole => {
        throwIfSquadIsUndefined(squad, "getSquaddieRole")
        const { inBattleSquaddieId, outOfBattleSquaddieId } = battleSquaddieId
        const callName = "getSquaddieRole"
        if (
            !squad.squaddies.has(outOfBattleSquaddieId) ||
            !squad.squaddies.get(outOfBattleSquaddieId)?.has(inBattleSquaddieId)
        ) {
            throw new Error(
                `[SquaddieService.${callName}]: no squaddie ${outOfBattleSquaddieId} ${inBattleSquaddieId} found in this squad]`
            )
        }

        return squad.squaddies
            .get(outOfBattleSquaddieId)!
            .get(inBattleSquaddieId)!
    },
    clone: (original: Squad): Squad => clone(original),
}

const cloneSquaddiesById = (squaddies: Squad["squaddies"]) => {
    const newSquaddies: Map<string, Map<number, TSquaddieRole>> = new Map()
    for (const [outOfBattleId, inBattleMap] of squaddies.entries()) {
        newSquaddies.set(outOfBattleId, new Map())
        for (const [inBattleId, role] of inBattleMap.entries()) {
            newSquaddies.get(outOfBattleId)?.set(inBattleId, role)
        }
    }
    return newSquaddies
}

const clone = (original: Squad): Squad => {
    return {
        id: original.id,
        affiliation: original.affiliation,
        squaddies: cloneSquaddiesById(original.squaddies),
    }
}

const throwIfSquadIsUndefined = (squad: Squad, callName: string) => {
    if (squad == undefined)
        throw new Error(`[SquaddieService.${callName}]: squad must be defined`)
}
