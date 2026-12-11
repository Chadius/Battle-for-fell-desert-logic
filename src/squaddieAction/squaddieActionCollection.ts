import { DataLoadService } from "../dataLoad/dataLoadService.js"
import {
    type DataLoadError,
    DataObjectType,
} from "../dataLoad/dataLoadError.js"
import {
    type SerializedSquaddieAction,
    type SquaddieAction,
    SquaddieActionService,
} from "./squaddieAction.js"

export interface SquaddieActionCollection {
    actionById: Map<string, SquaddieAction>
}

export const SquaddieActionCollectionService = {
    new: (): SquaddieActionCollection => constructNewCollection(),
    serialize: (
        collection: SquaddieActionCollection
    ): SerializedSquaddieAction[] => {
        throwIfCollectionIsUndefined(collection, "serialize")
        return Array.from(collection.actionById.values()).map(
            SquaddieActionService.serialize
        )
    },
    deserializeAll: (
        entries: unknown[]
    ): { collection: SquaddieActionCollection; errors: DataLoadError[] } => {
        const { deserializedEntries, errors } =
            DataLoadService.deserializeEntries({
                entries,
                dataObjectType: DataObjectType.SQUADDIE_ACTION,
                safeDeserialize: SquaddieActionService.safeDeserialize,
            })
        const collection: SquaddieActionCollection = constructNewCollection()
        for (const squaddieAction of deserializedEntries) {
            collection.actionById.set(squaddieAction.id, squaddieAction)
        }
        return { collection, errors }
    },
    addOrUpdate: ({
        collection,
        squaddieAction,
    }: {
        collection: SquaddieActionCollection
        squaddieAction: SquaddieAction
    }): SquaddieActionCollection => {
        throwIfCollectionIsUndefined(collection, "addOrUpdate")
        const newCollection = clone(collection)
        newCollection.actionById.set(squaddieAction.id, squaddieAction)
        return newCollection
    },
    get: ({
        collection,
        id,
    }: {
        collection: SquaddieActionCollection
        id: string
    }): SquaddieAction | undefined => {
        throwIfCollectionIsUndefined(collection, "get")
        return collection.actionById.get(id)
    },
    remove: ({
        collection,
        actionId,
    }: {
        collection: SquaddieActionCollection
        actionId: string
    }) => {
        throwIfCollectionIsUndefined(collection, "remove")
        const newCollection = clone(collection)
        newCollection.actionById.delete(actionId)
        return newCollection
    },
    has: ({
        collection,
        id,
    }: {
        collection: SquaddieActionCollection
        id: string
    }): boolean => {
        throwIfCollectionIsUndefined(collection, "has")
        return collection.actionById.has(id)
    },
}

const constructNewCollection = (): SquaddieActionCollection => ({
    actionById: new Map(),
})

const clone = (
    original: SquaddieActionCollection
): SquaddieActionCollection => {
    return {
        actionById: new Map(original.actionById),
    }
}

const throwIfCollectionIsUndefined = (
    collection: SquaddieActionCollection,
    callName: string
) => {
    if (collection == undefined)
        throw new Error(
            `[SquaddieActionCollection.${callName}]: collection must be defined`
        )
}
