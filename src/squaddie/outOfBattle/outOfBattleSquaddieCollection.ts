import { DataLoadService } from "../../dataLoad/dataLoadService.js"
import {
    type DataLoadError,
    DataObjectType,
} from "../../dataLoad/dataLoadError.js"
import {
    type OutOfBattleSquaddie,
    OutOfBattleSquaddieService,
    type SerializedOutOfBattleSquaddie,
} from "./outOfBattleSquaddie.js"
import type { TSquaddieAffiliation } from "../../affiliation/affiliation.js"

export interface OutOfBattleSquaddieCollection {
    outOfBattleSquaddieById: Map<string, OutOfBattleSquaddie>
}

export const OutOfBattleSquaddieCollectionService = {
    new: (): OutOfBattleSquaddieCollection => ({
        outOfBattleSquaddieById: new Map(),
    }),
    serialize: (
        collection: OutOfBattleSquaddieCollection
    ): SerializedOutOfBattleSquaddie[] => {
        return Array.from(collection.outOfBattleSquaddieById.values()).map(
            OutOfBattleSquaddieService.serialize
        )
    },
    deserializeAll: (
        entries: unknown[]
    ): {
        collection: OutOfBattleSquaddieCollection
        errors: DataLoadError[]
    } => {
        const { deserializedEntries, errors } =
            DataLoadService.deserializeEntries({
                entries,
                dataObjectType: DataObjectType.OUT_OF_BATTLE_SQUADDIE,
                safeDeserialize: OutOfBattleSquaddieService.safeDeserialize,
            })
        const collection: OutOfBattleSquaddieCollection = {
            outOfBattleSquaddieById: new Map(),
        }
        for (const outOfBattleSquaddie of deserializedEntries) {
            collection.outOfBattleSquaddieById.set(
                outOfBattleSquaddie.id,
                outOfBattleSquaddie
            )
        }
        return { collection, errors }
    },
    addOrUpdateOutOfBattleSquaddie: ({
        collection,
        outOfBattleSquaddie,
    }: {
        collection: OutOfBattleSquaddieCollection
        outOfBattleSquaddie: OutOfBattleSquaddie
    }): OutOfBattleSquaddieCollection => {
        const newCollection = clone(collection)
        newCollection.outOfBattleSquaddieById.set(
            outOfBattleSquaddie.id,
            outOfBattleSquaddie
        )
        return newCollection
    },
    getSquaddie: ({
        collection,
        id,
    }: {
        collection: OutOfBattleSquaddieCollection
        id: string
    }): OutOfBattleSquaddie | undefined => {
        return collection.outOfBattleSquaddieById.get(id)
    },
    deleteSquaddie: ({
        collection,
        id,
    }: {
        collection: OutOfBattleSquaddieCollection
        id: string
    }) => {
        const newCollection = clone(collection)
        newCollection.outOfBattleSquaddieById.delete(id)
        return newCollection
    },
    getAllAttributeIds: ({
        collection,
    }: {
        collection: OutOfBattleSquaddieCollection
    }): string[] => {
        return [
            ...new Set(
                Object.values(collection.outOfBattleSquaddieById).map(
                    (squaddie) => squaddie.attributeSheetId
                )
            ),
        ]
    },
    getAllWithSquaddieAffiliation: ({
        collection,
        squaddieAffiliation,
    }: {
        collection: OutOfBattleSquaddieCollection
        squaddieAffiliation: TSquaddieAffiliation
    }): OutOfBattleSquaddie[] => {
        throwIfCollectionIsUndefined(
            collection,
            "getAllWithSquaddieAffiliation"
        )
        return [...collection.outOfBattleSquaddieById.values()].filter(
            (outOfBattleSquaddie) =>
                outOfBattleSquaddie.affiliation == squaddieAffiliation
        )
    },
}

const clone = (
    original: OutOfBattleSquaddieCollection
): OutOfBattleSquaddieCollection => {
    const outOfBattleSquaddieById: Map<string, OutOfBattleSquaddie> = new Map()
    for (const [
        id,
        outOfBattleSquaddie,
    ] of original.outOfBattleSquaddieById.entries()) {
        outOfBattleSquaddieById.set(
            id,
            OutOfBattleSquaddieService.clone(outOfBattleSquaddie)
        )
    }

    return {
        outOfBattleSquaddieById,
    }
}

const throwIfCollectionIsUndefined = (
    collection: OutOfBattleSquaddieCollection,
    callName: string
) => {
    if (collection == undefined)
        throw new Error(
            `[OutBattleSquaddieCollectionService.${callName}]: collection must be defined`
        )
}
