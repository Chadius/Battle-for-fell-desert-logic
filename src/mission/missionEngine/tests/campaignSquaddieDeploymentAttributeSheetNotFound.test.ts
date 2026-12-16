import { beforeEach, describe, expect, it } from "vitest"
import {
    CampaignTestHarness,
    CampaignTestHarnessIds,
} from "../../../testUtils/campaign/campaignTestHarness.js"
import { CampaignSquaddieService } from "../../../campaign/army/campaignSquaddie.js"
import { FinalizeLoadingMissionRejectionReason } from "../finalizeLoadingMissionRejection.js"
import { OutOfBattleSquaddieService } from "../../../squaddie/outOfBattle/outOfBattleSquaddie.js"
import { SquaddieAffiliation } from "../../../affiliation/affiliation.js"

const REM_CAMPAIGN_SQUADDIE_ID = CampaignTestHarnessIds.rem.campaignSquaddieId
const REM_OUT_OF_BATTLE_SQUADDIE_ID =
    CampaignTestHarnessIds.rem.outOfBattleSquaddieId
const NOT_LOADED_OUT_OF_BATTLE_SQUADDIE_ID = "not-loaded-squaddie"
const MISSING_ATTRIBUTE_SHEET_ID = "missing-attribute-sheet"

const giveRemsArmyEntryAMissingAttributeSheet = (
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

const giveRemsLoadedSquaddieAMissingAttributeSheet = (
    harness: CampaignTestHarness
) => {
    harness.getOutOfBattleSquaddieManager().addOrUpdateSquaddie(
        OutOfBattleSquaddieService.new({
            id: REM_OUT_OF_BATTLE_SQUADDIE_ID,
            attributeSheetId: MISSING_ATTRIBUTE_SHEET_ID,
            affiliation: SquaddieAffiliation.PLAYER,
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
            giveRemsArmyEntryAMissingAttributeSheet(
                harness,
                NOT_LOADED_OUT_OF_BATTLE_SQUADDIE_ID
            )
        })

        it("rejects the mission, naming the campaign squaddie and the army entry's attribute sheet, with no out-of-battle squaddie", () => {
            const result = harness.finalizeLoadingMission()

            expect(result).toEqual({
                isValid: false,
                rejection: {
                    reason: FinalizeLoadingMissionRejectionReason.CAMPAIGN_SQUADDIE_ATTRIBUTE_SHEET_NOT_FOUND,
                    attributeSheetsNotFound: [
                        {
                            campaignSquaddieId: REM_CAMPAIGN_SQUADDIE_ID,
                            outOfBattleSquaddieId: undefined,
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

    describe("when the campaign squaddie's loaded out-of-battle squaddie names an attribute sheet that is not loaded", () => {
        beforeEach(() => {
            giveRemsLoadedSquaddieAMissingAttributeSheet(harness)
        })

        it("rejects the mission, naming the campaign squaddie, the out-of-battle squaddie and the attribute sheet", () => {
            const result = harness.finalizeLoadingMission()

            expect(result).toEqual({
                isValid: false,
                rejection: {
                    reason: FinalizeLoadingMissionRejectionReason.CAMPAIGN_SQUADDIE_ATTRIBUTE_SHEET_NOT_FOUND,
                    attributeSheetsNotFound: [
                        {
                            campaignSquaddieId: REM_CAMPAIGN_SQUADDIE_ID,
                            outOfBattleSquaddieId:
                                REM_OUT_OF_BATTLE_SQUADDIE_ID,
                            attributeSheetId: MISSING_ATTRIBUTE_SHEET_ID,
                        },
                    ],
                },
            })
        })
    })

    describe("when the campaign squaddie's attribute sheet is missing but its loaded out-of-battle squaddie has one", () => {
        it("accepts the mission, because the loaded squaddie's attribute sheet is used", () => {
            giveRemsArmyEntryAMissingAttributeSheet(
                harness,
                REM_OUT_OF_BATTLE_SQUADDIE_ID
            )

            expect(harness.finalizeLoadingMission()).toEqual({ isValid: true })
        })
    })

    describe("when the squaddie missing an attribute sheet is injured", () => {
        it("accepts the mission, because the injured squaddie cannot deploy", () => {
            giveRemsArmyEntryAMissingAttributeSheet(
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
