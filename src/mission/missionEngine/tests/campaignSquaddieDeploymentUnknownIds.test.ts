import { beforeEach, describe, expect, it } from "vitest"
import {
    CampaignTestHarness,
    CampaignTestHarnessIds,
} from "../../../testUtils/campaign/campaignTestHarness.js"
import { CampaignSquaddieDeploymentRejectionReason } from "../campaignSquaddieDeploymentRejection.js"

const LINI_COORDINATE_ID = CampaignTestHarnessIds.lini.coordinateId
const OPEN_COORDINATE_ID = CampaignTestHarnessIds.openCoordinateId
const REM_CAMPAIGN_SQUADDIE_ID = CampaignTestHarnessIds.rem.campaignSquaddieId
const UNKNOWN_COORDINATE_ID = "unknown-coordinate"
const UNKNOWN_CAMPAIGN_SQUADDIE_ID = "unknown-campaign-squaddie"

const unknownCoordinateRejection = {
    isValid: false,
    rejection: {
        reason: CampaignSquaddieDeploymentRejectionReason.UNKNOWN_COORDINATE_ID,
        coordinateId: UNKNOWN_COORDINATE_ID,
    },
}

describe("MissionEngine campaign squaddie deployment before deployment begins", () => {
    let harness: CampaignTestHarness

    beforeEach(() => {
        harness = new CampaignTestHarness()
    })

    it("deploying throws an error naming deployCampaignSquaddie", () => {
        expect(() =>
            harness.deployCampaignSquaddie({
                coordinateId: OPEN_COORDINATE_ID,
                campaignSquaddieId: REM_CAMPAIGN_SQUADDIE_ID,
            })
        ).toThrow("[MissionEngine.deployCampaignSquaddie]")
    })

    it("undeploying throws an error naming undeployCampaignSquaddie", () => {
        expect(() =>
            harness.undeployCampaignSquaddie(LINI_COORDINATE_ID)
        ).toThrow("[MissionEngine.undeployCampaignSquaddie]")
    })

    it("swapping throws an error naming swapCampaignSquaddieDeployment", () => {
        expect(() =>
            harness.swapCampaignSquaddieDeployment({
                coordinateIdA: LINI_COORDINATE_ID,
                coordinateIdB: OPEN_COORDINATE_ID,
            })
        ).toThrow("[MissionEngine.swapCampaignSquaddieDeployment]")
    })
})

describe("MissionEngine campaign squaddie deployment with unknown IDs", () => {
    let harness: CampaignTestHarness

    beforeEach(() => {
        harness = new CampaignTestHarness()
        harness.finalizeLoadingMission()
    })

    describe("when deploying a campaign squaddie who is not in the army", () => {
        it("rejects the deployment, naming the campaign squaddie", () => {
            const result = harness.deployCampaignSquaddie({
                coordinateId: OPEN_COORDINATE_ID,
                campaignSquaddieId: UNKNOWN_CAMPAIGN_SQUADDIE_ID,
            })

            expect(result).toEqual({
                isValid: false,
                rejection: {
                    reason: CampaignSquaddieDeploymentRejectionReason.UNKNOWN_CAMPAIGN_SQUADDIE_ID,
                    campaignSquaddieId: UNKNOWN_CAMPAIGN_SQUADDIE_ID,
                },
            })
        })
    })

    describe("when deploying to a coordinate the mission does not have", () => {
        it("rejects the deployment, naming the coordinate", () => {
            const result = harness.deployCampaignSquaddie({
                coordinateId: UNKNOWN_COORDINATE_ID,
                campaignSquaddieId: REM_CAMPAIGN_SQUADDIE_ID,
            })

            expect(result).toEqual(unknownCoordinateRejection)
        })
    })

    describe("when undeploying from a coordinate the mission does not have", () => {
        it("rejects the undeployment, naming the coordinate", () => {
            const result = harness.undeployCampaignSquaddie(
                UNKNOWN_COORDINATE_ID
            )

            expect(result).toEqual(unknownCoordinateRejection)
        })
    })

    describe("when swapping with a coordinate the mission does not have", () => {
        it("rejects the swap, naming the unknown coordinate", () => {
            const result = harness.swapCampaignSquaddieDeployment({
                coordinateIdA: OPEN_COORDINATE_ID,
                coordinateIdB: UNKNOWN_COORDINATE_ID,
            })

            expect(result).toEqual(unknownCoordinateRejection)
        })
    })

    describe("when every ID is known", () => {
        it("accepts the deployment", () => {
            const result = harness.deployCampaignSquaddie({
                coordinateId: OPEN_COORDINATE_ID,
                campaignSquaddieId: REM_CAMPAIGN_SQUADDIE_ID,
            })

            expect(result).toEqual({ isValid: true })
        })

        it("accepts the undeployment", () => {
            const result = harness.undeployCampaignSquaddie(LINI_COORDINATE_ID)

            expect(result).toEqual({ isValid: true })
        })

        it("accepts the swap", () => {
            const result = harness.swapCampaignSquaddieDeployment({
                coordinateIdA: LINI_COORDINATE_ID,
                coordinateIdB: OPEN_COORDINATE_ID,
            })

            expect(result).toEqual({ isValid: true })
        })
    })
})
