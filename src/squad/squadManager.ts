import type { BattleSquaddieId } from "../squaddie/inBattle/battleSquaddieId.js"
import type { Squad } from "./squad.js"
import {
    type SquadCollection,
    SquadCollectionService,
    type SquadMember,
} from "./squadCollection.js"
import type { TSquaddieRole } from "./roles.js"

export class SquadManager {
    squadCollection?: SquadCollection

    constructor(squadCollection?: SquadCollection) {
        this.squadCollection = squadCollection
    }

    addSquad(squad: Squad): void {
        this.throwIfSquadCollectionIsUndefined(this.addSquad.name)

        this.squadCollection = SquadCollectionService.addOrUpdateSquad({
            collection: this.squadCollection!,
            squad,
        })
    }

    getSquad(id: string): Squad | undefined {
        this.throwIfSquadCollectionIsUndefined(this.getSquad.name)

        return SquadCollectionService.getSquad({
            collection: this.squadCollection!,
            id,
        })
    }

    addSquaddie({
        squadId,
        battleSquaddieId,
        role,
    }: {
        squadId: string
        battleSquaddieId: BattleSquaddieId
        role: TSquaddieRole
    }): void {
        this.throwIfSquadCollectionIsUndefined(this.addSquaddie.name)
        this.throwIfSquadDoesNotExist(this.addSquaddie.name, squadId)

        this.squadCollection = SquadCollectionService.addSquaddie({
            collection: this.squadCollection!,
            squadId,
            battleSquaddieId,
            role,
        })
    }

    getSquaddie({
        squadId,
        battleSquaddieId,
    }: {
        squadId: string
        battleSquaddieId: BattleSquaddieId
    }): SquadMember {
        this.throwIfSquadCollectionIsUndefined(this.getSquaddie.name)
        this.throwIfSquadDoesNotExist(this.getSquaddie.name, squadId)

        const squadMember = SquadCollectionService.getSquaddie({
            collection: this.squadCollection!,
            squadId,
            battleSquaddieId,
        })

        if (squadMember == undefined)
            throw new Error(
                `[SquadManager.${this.getSquaddie.name}]: no squaddie found for ${battleSquaddieId.outOfBattleSquaddieId}.${battleSquaddieId.inBattleSquaddieId}`
            )

        return squadMember
    }

    removeSquaddie({
        squadId,
        battleSquaddieId,
    }: {
        squadId: string
        battleSquaddieId: BattleSquaddieId
    }): void {
        this.throwIfSquadCollectionIsUndefined(this.removeSquaddie.name)
        this.throwIfSquadDoesNotExist(this.removeSquaddie.name, squadId)

        this.squadCollection = SquadCollectionService.removeSquaddie({
            collection: this.squadCollection!,
            squadId,
            battleSquaddieId,
        })
    }

    doesSquaddieExist({
        squadId,
        battleSquaddieId,
    }: {
        squadId: string
        battleSquaddieId: BattleSquaddieId
    }): boolean {
        try {
            const squadMember = this.getSquaddie({
                squadId,
                battleSquaddieId,
            })
            return squadMember != undefined
        } catch {
            return false
        }
    }

    private throwIfSquadCollectionIsUndefined(callName: string): void {
        if (this.squadCollection == undefined) {
            throw new Error(
                `[SquadManager.${callName}]: squadCollection must be defined`
            )
        }
    }

    private throwIfSquadDoesNotExist(callName: string, squadId: string): void {
        const squad = SquadCollectionService.getSquad({
            collection: this.squadCollection!,
            id: squadId,
        })
        if (squad == undefined) {
            throw new Error(
                `[SquadManager.${callName}]: squad ${squadId} does not exist`
            )
        }
    }
}
