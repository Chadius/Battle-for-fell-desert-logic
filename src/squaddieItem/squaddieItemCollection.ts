import { DataLoadService } from "../dataLoad/dataLoadService.js"
import {
    type DataLoadError,
    DataObjectType,
} from "../dataLoad/dataLoadError.js"
import {
    type SerializedSquaddieItem,
    type SquaddieItem,
    SquaddieItemService,
} from "./squaddieItem.js"

export interface SquaddieItemCollection {
    itemById: Map<string, SquaddieItem>
}

export const SquaddieItemCollectionService = {
    new: (): SquaddieItemCollection => constructNew(),
    serialize: (
        collection: SquaddieItemCollection
    ): SerializedSquaddieItem[] => {
        throwIfCollectionIsUndefined(collection, "serialize")
        return Array.from(collection.itemById.values()).map(
            SquaddieItemService.serialize
        )
    },
    deserializeAll: (
        entries: unknown[]
    ): { collection: SquaddieItemCollection; errors: DataLoadError[] } => {
        const { deserializedEntries, errors } =
            DataLoadService.deserializeEntries({
                entries,
                dataObjectType: DataObjectType.SQUADDIE_ITEM,
                safeDeserialize: SquaddieItemService.safeDeserialize,
            })
        const collection: SquaddieItemCollection = constructNew()
        for (const squaddieItem of deserializedEntries) {
            collection.itemById.set(squaddieItem.id, squaddieItem)
        }
        return { collection, errors }
    },
    addOrUpdate: ({
        collection,
        squaddieItem,
    }: {
        collection: SquaddieItemCollection
        squaddieItem: SquaddieItem
    }): SquaddieItemCollection => {
        const newCollection = clone(collection)
        newCollection.itemById.set(squaddieItem.id, squaddieItem)
        return newCollection
    },
    get: ({
        collection,
        id,
    }: {
        collection: SquaddieItemCollection
        id: string
    }): SquaddieItem | undefined => {
        throwIfCollectionIsUndefined(collection, "get")
        return collection.itemById.get(id)
    },
    remove: ({
        collection,
        id,
    }: {
        collection: SquaddieItemCollection
        id: string
    }): SquaddieItemCollection => {
        throwIfCollectionIsUndefined(collection, "remove")
        const newCollection = clone(collection)
        newCollection.itemById.delete(id)
        return newCollection
    },
    has: ({
        collection,
        id,
    }: {
        collection: SquaddieItemCollection
        id: string
    }): boolean => {
        throwIfCollectionIsUndefined(collection, "has")
        return collection.itemById.has(id)
    },
}

const constructNew = (): SquaddieItemCollection => {
    return {
        itemById: new Map(),
    }
}

const clone = (original: SquaddieItemCollection): SquaddieItemCollection => {
    const clone = constructNew()
    clone.itemById = new Map(original.itemById)
    return clone
}

const throwIfCollectionIsUndefined = (
    squaddieItemCollection: SquaddieItemCollection,
    callName: string
) => {
    if (squaddieItemCollection == undefined)
        throw new Error(
            `[SquaddieItemCollection.${callName}]: collection must be defined`
        )
}
