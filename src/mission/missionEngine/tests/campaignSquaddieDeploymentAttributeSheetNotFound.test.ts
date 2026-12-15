import { beforeEach, describe, expect, it } from "vitest"
import {
    CampaignTestHarness,
    CampaignTestHarnessIds,
} from "../../../testUtils/campaign/campaignTestHarness.js"
import { CampaignSquaddieService } from "../../../campaign/army/campaignSquaddie.js"
import { FinalizeLoadingMissionRejectionReason } from "../finalizeLoadingMissionRejection.js"

const REM_CAMPAIGN_SQUADDIE_ID = CampaignTestHarnessIds.rem.campaignSquaddieId
const REM_OUT_OF_BATTLE_SQUADDIE_ID =
    CampaignTestHarnessIds.rem.outOfBattleSquaddieId
const NOT_LOADED_OUT_OF_BATTLE_SQUADDIE_ID = "not-loaded-squaddie"
const MISSING_ATTRIBUTE_SHEET_ID = "missing-attribute-sheet"

const giveRemAMissingAttributeSheet = (
    harness: CampaignTestHarness,
    outOfBattleSquaddieId: string
) => {
    harness.getArmyManager().addOrUpdate(
        CampaignSquaddieService.new({
            id: REM_CAMPAIGN_SQUADDIE_ID,
            outOfBattleSquaddieId,
            outOfBattleAttributeSheetId: MISSING_ATTRIBUTE_SHEET_ID,
        })
    )
}

describe("MissionEngine.finalizeLoadingMission when a campaign squaddie's attribute sheet is not loaded", () => {
    let harness: CampaignTestHarness

    beforeEach(() => {
        harness = new CampaignTestHarness()
    })

    describe("when a squaddie who can deploy has no loaded squaddie or attribute sheet", () => {
        beforeEach(() => {
            giveRemAMissingAttributeSheet(
                harness,
                NOT_LOADED_OUT_OF_BATTLE_SQUADDIE_ID
            )
        })

        it("rejects the mission, naming the squaddie and the attribute sheet", () => {
            const result = harness.finalizeLoadingMission()

            expect(result).toEqual({
                isValid: false,
                rejection: {
                    reason: FinalizeLoadingMissionRejectionReason.CAMPAIGN_SQUADDIE_ATTRIBUTE_SHEET_NOT_FOUND,
                    attributeSheetsNotFound: [
                        {
                            campaignSquaddieId: REM_CAMPAIGN_SQUADDIE_ID,
                            attributeSheetId: MISSING_ATTRIBUTE_SHEET_ID,
                        },
                    ],
                },
            })
        })

        it("does not begin deployment", () => {
            harness.finalizeLoadingMission()

            expect(harness.isCampaignSquaddieDeploymentInProgress()).toBe(false)
        })
    })

    describe("when the campaign squaddie's attribute sheet is missing but its loaded out-of-battle squaddie has one", () => {
        it("accepts the mission, because the loaded squaddie's attribute sheet is used", () => {
            giveRemAMissingAttributeSheet(
                harness,
                REM_OUT_OF_BATTLE_SQUADDIE_ID
            )

            expect(harness.finalizeLoadingMission()).toEqual({ isValid: true })
        })
    })

    describe("when the squaddie missing an attribute sheet is injured", () => {
        it("accepts the mission, because the injured squaddie cannot deploy", () => {
            giveRemAMissingAttributeSheet(
                harness,
                NOT_LOADED_OUT_OF_BATTLE_SQUADDIE_ID
            )
            harness.injureCampaignSquaddie({
                campaignSquaddieId: REM_CAMPAIGN_SQUADDIE_ID,
                injury: { duration: 1 },
            })

            expect(harness.finalizeLoadingMission()).toEqual({ isValid: true })
        })
    })
})
