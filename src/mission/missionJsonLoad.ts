import type {
    DataLoadError,
    TDataObjectType,
} from "../dataLoad/dataLoadError.js"
import type { EnumLike } from "../enum.js"

export interface CampaignJsonData {
    squaddies?: unknown
    attributeSheets?: unknown
    items?: unknown
    actions?: unknown
}

export interface MissionJsonData {
    squaddies?: unknown
    attributeSheets?: unknown
    items?: unknown
    maps?: unknown
    actions?: unknown
    missionState: unknown
    campaignData?: CampaignJsonData
}

export type MissionLoadError = DataLoadError & {
    dataSource: TMissionDataSource
}

export interface MissionOverridesCampaignEntryWarning {
    reason: typeof MissionLoadWarningReason.MISSION_OVERRIDES_CAMPAIGN_ENTRY
    dataObjectType: TDataObjectType
    entryId: string
}

export type MissionLoadResult =
    | { isValid: true; warnings: MissionOverridesCampaignEntryWarning[] }
    | { isValid: false; loadErrors: MissionLoadError[] }
    | {
          isValid: false
          validationErrors: string[]
          warnings: MissionOverridesCampaignEntryWarning[]
      }

export type MissionStateLoadResult =
    | { isValid: true }
    | { isValid: false; loadErrors: DataLoadError[] }
    | { isValid: false; validationErrors: string[] }

export const MissionDataSource = {
    MISSION: "MISSION",
    CAMPAIGN: "CAMPAIGN",
} as const satisfies Record<string, string>
export type TMissionDataSource = EnumLike<typeof MissionDataSource>

export const MissionLoadWarningReason = {
    MISSION_OVERRIDES_CAMPAIGN_ENTRY: "MISSION_OVERRIDES_CAMPAIGN_ENTRY",
} as const satisfies Record<string, string>
export type TMissionLoadWarningReason = EnumLike<
    typeof MissionLoadWarningReason
>
