import type { EnumLike } from "../enum.js"

export interface DataLoadIssue {
    path: (string | number)[]
    message: string
}

export interface SectionIsNotAnEntryOrListError {
    reason: typeof DataLoadErrorReason.SECTION_IS_NOT_AN_ENTRY_OR_LIST
    dataObjectType: TDataObjectType
    receivedJsonType: TReceivedJsonType
}

export interface EntryIsInvalidError {
    reason: typeof DataLoadErrorReason.ENTRY_IS_INVALID
    dataObjectType: TDataObjectType
    entryIndex: number
    entryId: string | undefined
    issues: DataLoadIssue[]
}

export type DataLoadError = SectionIsNotAnEntryOrListError | EntryIsInvalidError

export const DataLoadErrorReason = {
    SECTION_IS_NOT_AN_ENTRY_OR_LIST: "SECTION_IS_NOT_AN_ENTRY_OR_LIST",
    ENTRY_IS_INVALID: "ENTRY_IS_INVALID",
} as const satisfies Record<string, string>
export type TDataLoadErrorReason = EnumLike<typeof DataLoadErrorReason>

export const DataObjectType = {
    OUT_OF_BATTLE_SQUADDIE: "OUT_OF_BATTLE_SQUADDIE",
    OUT_OF_BATTLE_SQUADDIE_ATTRIBUTE_SHEET:
        "OUT_OF_BATTLE_SQUADDIE_ATTRIBUTE_SHEET",
    SQUADDIE_ITEM: "SQUADDIE_ITEM",
    COORDINATE_MAP: "COORDINATE_MAP",
    SQUADDIE_ACTION: "SQUADDIE_ACTION",
    MISSION_STATE: "MISSION_STATE",
    IN_BATTLE_SQUADDIE_COLLECTION: "IN_BATTLE_SQUADDIE_COLLECTION",
    MISSION_ENGINE: "MISSION_ENGINE",
    CAMPAIGN_SQUADDIE: "CAMPAIGN_SQUADDIE",
    CAMPAIGN_SQUADDIE_DEPLOYMENT_COORDINATE:
        "CAMPAIGN_SQUADDIE_DEPLOYMENT_COORDINATE",
} as const satisfies Record<string, string>
export type TDataObjectType = EnumLike<typeof DataObjectType>

export const ReceivedJsonType = {
    NULL: "NULL",
    UNDEFINED: "UNDEFINED",
    STRING: "STRING",
    NUMBER: "NUMBER",
    BOOLEAN: "BOOLEAN",
    NOT_A_JSON_VALUE: "NOT_A_JSON_VALUE",
} as const satisfies Record<string, string>
export type TReceivedJsonType = EnumLike<typeof ReceivedJsonType>
