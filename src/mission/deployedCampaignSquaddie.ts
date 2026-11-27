import { z } from "zod"
import {
    type BattleSquaddieId,
    battleSquaddieIdSchema,
} from "../squaddie/inBattle/battleSquaddieId.js"

export interface DeployedCampaignSquaddie {
    campaignSquaddieId: string
    battleSquaddieId: BattleSquaddieId
}

export const deployedCampaignSquaddieSchema = z.object({
    campaignSquaddieId: z.string().min(1),
    battleSquaddieId: battleSquaddieIdSchema,
})

export type SerializedDeployedCampaignSquaddie = z.infer<
    typeof deployedCampaignSquaddieSchema
>

export const DeployedCampaignSquaddieService = {
    clone: (
        deployedCampaignSquaddie: DeployedCampaignSquaddie
    ): DeployedCampaignSquaddie => ({
        campaignSquaddieId: deployedCampaignSquaddie.campaignSquaddieId,
        battleSquaddieId: { ...deployedCampaignSquaddie.battleSquaddieId },
    }),
}
