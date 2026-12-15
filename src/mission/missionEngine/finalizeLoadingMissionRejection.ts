import type { EnumLike } from "../../enum.js"
import type { CampaignSquaddieAttributeSheetNotFound } from "../campaignSquaddieMissionBridgeService.js"

export type FinalizeLoadingMissionRejection =
    | {
          reason: typeof FinalizeLoadingMissionRejectionReason.NO_PLAYER_SQUADDIE_CAN_DEPLOY
      }
    | {
          reason: typeof FinalizeLoadingMissionRejectionReason.CAMPAIGN_SQUADDIE_ATTRIBUTE_SHEET_NOT_FOUND
          attributeSheetsNotFound: CampaignSquaddieAttributeSheetNotFound[]
      }

export type FinalizeLoadingMissionResult =
    | { isValid: true }
    | { isValid: false; missionFileErrors: string[] }
    | { isValid: false; rejection: FinalizeLoadingMissionRejection }

export const FinalizeLoadingMissionRejectionReason = {
    NO_PLAYER_SQUADDIE_CAN_DEPLOY: "NO_PLAYER_SQUADDIE_CAN_DEPLOY",
    CAMPAIGN_SQUADDIE_ATTRIBUTE_SHEET_NOT_FOUND:
        "CAMPAIGN_SQUADDIE_ATTRIBUTE_SHEET_NOT_FOUND",
} as const satisfies Record<string, string>
export type TFinalizeLoadingMissionRejectionReason = EnumLike<
    typeof FinalizeLoadingMissionRejectionReason
>
