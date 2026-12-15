import type { EnumLike } from "../../enum.js"

export type CampaignSquaddieDeploymentRejection =
    | {
          reason: typeof CampaignSquaddieDeploymentRejectionReason.UNKNOWN_CAMPAIGN_SQUADDIE_ID
          campaignSquaddieId: string
      }
    | {
          reason: typeof CampaignSquaddieDeploymentRejectionReason.UNKNOWN_COORDINATE_ID
          coordinateId: string
      }

export type CampaignSquaddieDeploymentResult =
    | { isValid: true }
    | { isValid: false; rejection: CampaignSquaddieDeploymentRejection }

export const CampaignSquaddieDeploymentRejectionReason = {
    UNKNOWN_CAMPAIGN_SQUADDIE_ID: "UNKNOWN_CAMPAIGN_SQUADDIE_ID",
    UNKNOWN_COORDINATE_ID: "UNKNOWN_COORDINATE_ID",
} as const satisfies Record<string, string>
export type TCampaignSquaddieDeploymentRejectionReason = EnumLike<
    typeof CampaignSquaddieDeploymentRejectionReason
>
