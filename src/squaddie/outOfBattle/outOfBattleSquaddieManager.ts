import type { DataLoadError } from "../../dataLoad/dataLoadError.js"
import {
    type OutOfBattleSquaddieCollection,
    OutOfBattleSquaddieCollectionService,
} from "./outOfBattleSquaddieCollection.js"
import {
    type OutOfBattleSquaddieAttributeSheetCollection,
    OutOfBattleSquaddieAttributeSheetCollectionService,
} from "./outOfBattleSquaddieAttributeSheetCollection.js"
import {
    type OutOfBattleSquaddieAttributeSheet,
    type SerializedOutOfBattleSquaddieAttributeSheet,
} from "./outOfBattleSquaddieAttributeSheet.js"
import {
    type OutOfBattleSquaddie,
    type SerializedOutOfBattleSquaddie,
} from "./outOfBattleSquaddie.js"
import { type SquaddieMovementInfo } from "../squaddieMovementInfo.js"
import type { TSquaddieAffiliation } from "../../affiliation/affiliation.js"

export class OutOfBattleSquaddieManager {
    squaddieCollection?: OutOfBattleSquaddieCollection
    attributeSheetCollection?: OutOfBattleSquaddieAttributeSheetCollection

    constructor(
        squaddieCollection?: OutOfBattleSquaddieCollection,
        attributeSheetCollection?: OutOfBattleSquaddieAttributeSheetCollection
    ) {
        this.squaddieCollection = squaddieCollection
        this.attributeSheetCollection = attributeSheetCollection
    }

    addOrUpdateAttributeSheet(
        attributeSheet: OutOfBattleSquaddieAttributeSheet
    ) {
        this.throwIfSquaddieCollectionIsUndefined(
            this.addOrUpdateAttributeSheet.name
        )
        this.attributeSheetCollection =
            OutOfBattleSquaddieAttributeSheetCollectionService.addOrUpdateAttributeSheet(
                {
                    collection: this.attributeSheetCollection!,
                    attributeSheet,
                }
            )
    }

    getAttributeSheet(attributeId: string): OutOfBattleSquaddieAttributeSheet {
        this.throwIfAttributeSheetCollectionIsUndefined(
            this.getAttributeSheet.name
        )
        let attributeSheet =
            OutOfBattleSquaddieAttributeSheetCollectionService.getAttributeSheet(
                {
                    collection: this.attributeSheetCollection!,
                    id: attributeId,
                }
            )
        if (attributeSheet == undefined) {
            const callName = "getAttributeSheet"
            throw new Error(
                `[OutOfBattleSquaddieManager.${callName}]: no attributeSheet ${attributeId} found`
            )
        }
        return attributeSheet
    }

    hasAttributeSheet(attributeSheetId: string): boolean {
        this.throwIfAttributeSheetCollectionIsUndefined(
            this.hasAttributeSheet.name
        )
        return (
            OutOfBattleSquaddieAttributeSheetCollectionService.getAttributeSheet(
                {
                    collection: this.attributeSheetCollection!,
                    id: attributeSheetId,
                }
            ) != undefined
        )
    }

    addOrUpdateSquaddie(squaddie: OutOfBattleSquaddie) {
        this.throwIfSquaddieCollectionIsUndefined(this.addOrUpdateSquaddie.name)
        this.squaddieCollection =
            OutOfBattleSquaddieCollectionService.addOrUpdateOutOfBattleSquaddie(
                {
                    collection: this.squaddieCollection!,
                    outOfBattleSquaddie: squaddie,
                }
            )
    }

    getRawOutOfBattleSquaddie(id: string): OutOfBattleSquaddie | undefined {
        this.throwIfSquaddieCollectionIsUndefined(
            this.getRawOutOfBattleSquaddie.name
        )
        return OutOfBattleSquaddieCollectionService.getSquaddie({
            collection: this.squaddieCollection!,
            id,
        })
    }

    getSquaddie(outOfBattleSquaddieId: string):
        | {
              attributeSheet: OutOfBattleSquaddieAttributeSheet
              squaddie: OutOfBattleSquaddie
          }
        | undefined {
        this.throwIfSquaddieCollectionIsUndefined(this.getSquaddie.name)
        this.throwIfAttributeSheetCollectionIsUndefined(this.getSquaddie.name)
        const rawSquaddie = this.getRawOutOfBattleSquaddie(
            outOfBattleSquaddieId
        )
        if (rawSquaddie == undefined) return undefined

        const attributeSheetId = rawSquaddie.attributeSheetId
        try {
            return {
                attributeSheet: this.getAttributeSheet(attributeSheetId),
                squaddie: rawSquaddie,
            }
        } catch {
            return undefined
        }
    }

    deleteSquaddie(id: string) {
        this.throwIfSquaddieCollectionIsUndefined(this.deleteSquaddie.name)
        this.squaddieCollection =
            OutOfBattleSquaddieCollectionService.deleteSquaddie({
                collection: this.squaddieCollection!,
                id,
            })
    }

    deleteAllOrphanedAttributeSheets() {
        this.throwIfSquaddieCollectionIsUndefined(
            this.deleteAllOrphanedAttributeSheets.name
        )
        this.throwIfAttributeSheetCollectionIsUndefined(
            this.deleteAllOrphanedAttributeSheets.name
        )
        const allAttributeIds =
            OutOfBattleSquaddieCollectionService.getAllAttributeIds({
                collection: this.squaddieCollection!,
            })
        this.attributeSheetCollection =
            OutOfBattleSquaddieAttributeSheetCollectionService.onlyKeepTheseAttributeIds(
                {
                    collection: this.attributeSheetCollection!,
                    idsToKeep: allAttributeIds,
                }
            )
    }

    getItemCapacity({
        attributeSheetId,
        outOfBattleSquaddieId,
    }:
        | {
              attributeSheetId: string
              outOfBattleSquaddieId?: never
          }
        | {
              attributeSheetId?: never
              outOfBattleSquaddieId: string
          }): number {
        this.throwIfAttributeSheetCollectionIsUndefined(
            this.getItemCapacity.name
        )

        this.getAttributeSheetFromSquaddieOrAttributeSheet({
            attributeSheetId,
            outOfBattleSquaddieId,
        })

        return OutOfBattleSquaddieAttributeSheetCollectionService.getItemCapacity(
            {
                collection: this.attributeSheetCollection!,
                id: this.getAttributeSheetFromSquaddieOrAttributeSheet({
                    attributeSheetId,
                    outOfBattleSquaddieId,
                }).id,
            }
        )
    }

    getItemIds({
        attributeSheetId,
        outOfBattleSquaddieId,
    }:
        | {
              attributeSheetId: string
              outOfBattleSquaddieId?: never
          }
        | {
              attributeSheetId?: never
              outOfBattleSquaddieId: string
          }): string[] {
        this.throwIfAttributeSheetCollectionIsUndefined(this.getItemIds.name)

        return OutOfBattleSquaddieAttributeSheetCollectionService.getItemIds({
            collection: this.attributeSheetCollection!,
            id: this.getAttributeSheetFromSquaddieOrAttributeSheet({
                attributeSheetId,
                outOfBattleSquaddieId,
            }).id,
        })
    }

    addItem({
        attributeSheetId,
        outOfBattleSquaddieId,
        itemId,
    }:
        | {
              attributeSheetId: string
              outOfBattleSquaddieId?: never
              itemId: string
          }
        | {
              attributeSheetId?: never
              outOfBattleSquaddieId: string
              itemId: string
          }): void {
        this.throwIfAttributeSheetCollectionIsUndefined(this.addItem.name)

        this.attributeSheetCollection =
            OutOfBattleSquaddieAttributeSheetCollectionService.addItem({
                collection: this.attributeSheetCollection!,
                attributeSheetId:
                    this.getAttributeSheetFromSquaddieOrAttributeSheet({
                        attributeSheetId,
                        outOfBattleSquaddieId,
                    }).id,
                itemId,
            })
    }

    reorderItemSlots({
        attributeSheetId,
        outOfBattleSquaddieId,
        itemSlotA,
        itemSlotB,
    }:
        | {
              attributeSheetId: string
              outOfBattleSquaddieId?: never
              itemSlotA: number
              itemSlotB: number
          }
        | {
              attributeSheetId?: never
              outOfBattleSquaddieId: string
              itemSlotA: number
              itemSlotB: number
          }): void {
        this.throwIfAttributeSheetCollectionIsUndefined(
            this.reorderItemSlots.name
        )
        this.attributeSheetCollection =
            OutOfBattleSquaddieAttributeSheetCollectionService.reorderItemSlots(
                {
                    collection: this.attributeSheetCollection!,
                    attributeSheetId:
                        this.getAttributeSheetFromSquaddieOrAttributeSheet({
                            attributeSheetId,
                            outOfBattleSquaddieId,
                        }).id,
                    itemSlotA,
                    itemSlotB,
                }
            )
    }

    removeItem({
        outOfBattleSquaddieId,
        attributeSheetId,
        itemId,
    }:
        | {
              attributeSheetId: string
              outOfBattleSquaddieId?: never
              itemId: string
          }
        | {
              attributeSheetId?: never
              outOfBattleSquaddieId: string
              itemId: string
          }): void {
        this.throwIfAttributeSheetCollectionIsUndefined(
            this.reorderItemSlots.name
        )
        this.attributeSheetCollection =
            OutOfBattleSquaddieAttributeSheetCollectionService.removeItem({
                collection: this.attributeSheetCollection!,
                attributeSheetId:
                    this.getAttributeSheetFromSquaddieOrAttributeSheet({
                        attributeSheetId,
                        outOfBattleSquaddieId,
                    }).id,
                itemId,
            })
    }

    getSquaddieMovementInfo({
        outOfBattleSquaddieId,
    }: {
        outOfBattleSquaddieId: string
    }): SquaddieMovementInfo {
        this.throwIfAttributeSheetCollectionIsUndefined(
            this.getSquaddieMovementInfo.name
        )
        this.throwIfSquaddieCollectionIsUndefined(
            this.getSquaddieMovementInfo.name
        )

        const attributeSheet =
            this.getAttributeSheetFromSquaddieOrAttributeSheet({
                outOfBattleSquaddieId,
            })

        return OutOfBattleSquaddieAttributeSheetCollectionService.getSquaddieMovementInfo(
            {
                collection: this.attributeSheetCollection!,
                attributeSheetId: attributeSheet.id,
            }
        )
    }

    getSquaddieAffiliation(
        outOfBattleSquaddieId: string
    ): TSquaddieAffiliation {
        this.throwIfSquaddieCollectionIsUndefined(
            this.getSquaddieAffiliation.name
        )
        const outOfBattleSquaddie: OutOfBattleSquaddie | undefined =
            OutOfBattleSquaddieCollectionService.getSquaddie({
                collection: this.squaddieCollection!,
                id: outOfBattleSquaddieId,
            })
        if (outOfBattleSquaddie == undefined) {
            throw new Error(
                `[OutOfBattleSquaddieManager.${this.getSquaddieAffiliation.name}]: outOfBattleSquaddieId ${outOfBattleSquaddieId} not found`
            )
        }
        return outOfBattleSquaddie.affiliation
    }

    getAllWithSquaddieAffiliation(
        squaddieAffiliation: TSquaddieAffiliation
    ): OutOfBattleSquaddie[] {
        this.throwIfAttributeSheetCollectionIsUndefined(
            this.getAllWithSquaddieAffiliation.name
        )
        this.throwIfSquaddieCollectionIsUndefined(
            this.getAllWithSquaddieAffiliation.name
        )

        return OutOfBattleSquaddieCollectionService.getAllWithSquaddieAffiliation(
            {
                collection: this.squaddieCollection!,
                squaddieAffiliation,
            }
        )
    }

    serializeSquaddies(): SerializedOutOfBattleSquaddie[] {
        this.throwIfSquaddieCollectionIsUndefined(this.serializeSquaddies.name)
        return OutOfBattleSquaddieCollectionService.serialize(
            this.squaddieCollection!
        )
    }

    addSquaddiesFromJson(data: unknown): DataLoadError[] {
        this.throwIfSquaddieCollectionIsUndefined(
            this.addSquaddiesFromJson.name
        )
        const entries = Array.isArray(data) ? data : [data]
        const { collection, errors } =
            OutOfBattleSquaddieCollectionService.deserializeAll(entries)
        for (const squaddie of collection.outOfBattleSquaddieById.values()) {
            this.squaddieCollection =
                OutOfBattleSquaddieCollectionService.addOrUpdateOutOfBattleSquaddie(
                    {
                        collection: this.squaddieCollection!,
                        outOfBattleSquaddie: squaddie,
                    }
                )
        }
        return errors
    }

    serializeAttributeSheets(): SerializedOutOfBattleSquaddieAttributeSheet[] {
        this.throwIfAttributeSheetCollectionIsUndefined(
            this.serializeAttributeSheets.name
        )
        return OutOfBattleSquaddieAttributeSheetCollectionService.serialize(
            this.attributeSheetCollection!
        )
    }

    addAttributeSheetsFromJson(data: unknown): DataLoadError[] {
        this.throwIfAttributeSheetCollectionIsUndefined(
            this.addAttributeSheetsFromJson.name
        )
        const entries = Array.isArray(data) ? data : [data]
        const { collection, errors } =
            OutOfBattleSquaddieAttributeSheetCollectionService.deserializeAll(
                entries
            )
        for (const sheet of collection.sheetById.values()) {
            this.attributeSheetCollection =
                OutOfBattleSquaddieAttributeSheetCollectionService.addOrUpdateAttributeSheet(
                    {
                        collection: this.attributeSheetCollection!,
                        attributeSheet: sheet,
                    }
                )
        }
        return errors
    }

    private throwIfSquaddieCollectionIsUndefined(callName: string) {
        if (this.squaddieCollection == undefined)
            throw new Error(
                `[OutOfBattleSquaddieManager.${callName}]: squaddieCollection must be defined`
            )
    }

    private throwIfAttributeSheetCollectionIsUndefined(callName: string) {
        if (this.attributeSheetCollection == undefined)
            throw new Error(
                `[OutOfBattleSquaddieManager.${callName}]: attributeSheetCollection must be defined`
            )
    }
    private getAttributeSheetFromSquaddieOrAttributeSheet({
        attributeSheetId,
        outOfBattleSquaddieId,
    }: {
        attributeSheetId?: string
        outOfBattleSquaddieId?: string
    }): OutOfBattleSquaddieAttributeSheet {
        if (
            attributeSheetId == undefined &&
            outOfBattleSquaddieId != undefined
        ) {
            attributeSheetId = OutOfBattleSquaddieCollectionService.getSquaddie(
                {
                    collection: this.squaddieCollection!,
                    id: outOfBattleSquaddieId,
                }
            )?.attributeSheetId
        }

        if (attributeSheetId == undefined) {
            throw new Error(
                "[OutOfBattleSquaddieManager]: attributeSheetId must be defined"
            )
        }

        const attributeSheet =
            OutOfBattleSquaddieAttributeSheetCollectionService.getAttributeSheet(
                {
                    collection: this.attributeSheetCollection!,
                    id: attributeSheetId,
                }
            )

        if (attributeSheet == undefined) {
            throw new Error(
                "[OutOfBattleSquaddieManager]: attributeSheet must be defined"
            )
        }

        return attributeSheet
    }
}
