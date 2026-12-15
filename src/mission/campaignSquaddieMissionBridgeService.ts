import type { ArmyManager } from "../campaign/army/armyManager.js"
import {
    type CampaignSquaddieDeploymentCoordinateCollection,
    CampaignSquaddieDeploymentCoordinateCollectionService,
} from "./campaignSquaddieDeploymentCoordinateCollection.js"
import type { CampaignSquaddieDeploymentManager } from "./campaignSquaddieDeploymentManager.js"
import type { OutOfBattleSquaddieManager } from "../squaddie/outOfBattle/outOfBattleSquaddieManager.js"
import type { CampaignSquaddie } from "../campaign/army/campaignSquaddie.js"
import { OutOfBattleSquaddieService } from "../squaddie/outOfBattle/outOfBattleSquaddie.js"
import type { InBattleSquaddieManager } from "../squaddie/inBattle/inBattleSquaddieManager.js"
import type { CoordinateMapCollectionManager } from "../coordinateMap/coordinateMapManager.js"
import type { OffsetCoordinate } from "../coordinateMap/offsetCoordinate.js"
import { SquaddieAffiliation } from "../affiliation/affiliation.js"
import type { BattleSquaddieId } from "../squaddie/inBattle/battleSquaddieId.js"
import type { DeployedCampaignSquaddie } from "./deployedCampaignSquaddie.js"
import { CampaignSquaddieDeploymentValidationService } from "./campaignSquaddieDeploymentValidationService.js"

export interface CampaignSquaddieAttributeSheetNotFound {
    campaignSquaddieId: string
    attributeSheetId: string
}

export const CampaignSquaddieMissionBridgeService = {
    calculateAttributeSheetsNotFound: ({
        armyManager,
        outOfBattleSquaddieManager,
    }: {
        armyManager: ArmyManager
        outOfBattleSquaddieManager: OutOfBattleSquaddieManager
    }): CampaignSquaddieAttributeSheetNotFound[] =>
        armyManager
            .getAll()
            .filter(
                CampaignSquaddieDeploymentValidationService.isSquaddieEligible
            )
            .map((campaignSquaddie) => ({
                campaignSquaddieId: campaignSquaddie.id,
                attributeSheetId: attributeSheetIdUsedByCampaignSquaddie(
                    outOfBattleSquaddieManager,
                    campaignSquaddie
                ),
            }))
            .filter(
                ({ attributeSheetId }) =>
                    !outOfBattleSquaddieManager.hasAttributeSheet(
                        attributeSheetId
                    )
            ),
    deployAssignedCampaignSquaddies: ({
        armyManager,
        coordinateCollection,
        deploymentManager,
        outOfBattleSquaddieManager,
        inBattleSquaddieManager,
        coordinateMapCollectionManager,
        mapId,
    }: {
        armyManager: ArmyManager
        coordinateCollection: CampaignSquaddieDeploymentCoordinateCollection
        deploymentManager: CampaignSquaddieDeploymentManager
        outOfBattleSquaddieManager: OutOfBattleSquaddieManager
        inBattleSquaddieManager: InBattleSquaddieManager
        coordinateMapCollectionManager: CoordinateMapCollectionManager
        mapId: string
    }): DeployedCampaignSquaddie[] => {
        const deployedCampaignSquaddies: DeployedCampaignSquaddie[] = []
        for (const campaignSquaddieDeploymentCoordinate of CampaignSquaddieDeploymentCoordinateCollectionService.getAll(
            coordinateCollection
        )) {
            const campaignSquaddieId =
                deploymentManager.getAssignedCampaignSquaddieId(
                    campaignSquaddieDeploymentCoordinate.id
                )
            if (campaignSquaddieId == undefined) continue

            const campaignSquaddie = armyManager.get(campaignSquaddieId)

            ensureOutOfBattleSquaddieExists(
                outOfBattleSquaddieManager,
                campaignSquaddie
            )

            const battleSquaddieId = placeCampaignSquaddieOnMap({
                inBattleSquaddieManager,
                coordinateMapCollectionManager,
                campaignSquaddie,
                coordinate: campaignSquaddieDeploymentCoordinate.coordinate,
                mapId,
            })
            deployedCampaignSquaddies.push({
                campaignSquaddieId,
                battleSquaddieId,
            })
        }
        return deployedCampaignSquaddies
    },
}

const attributeSheetIdUsedByCampaignSquaddie = (
    outOfBattleSquaddieManager: OutOfBattleSquaddieManager,
    campaignSquaddie: CampaignSquaddie
): string =>
    outOfBattleSquaddieManager.getRawOutOfBattleSquaddie(
        campaignSquaddie.outOfBattleSquaddieId
    )?.attributeSheetId ?? campaignSquaddie.outOfBattleAttributeSheetId

const ensureOutOfBattleSquaddieExists = (
    outOfBattleSquaddieManager: OutOfBattleSquaddieManager,
    campaignSquaddie: CampaignSquaddie
): void => {
    if (
        outOfBattleSquaddieManager.getRawOutOfBattleSquaddie(
            campaignSquaddie.outOfBattleSquaddieId
        ) != undefined
    )
        return

    outOfBattleSquaddieManager.addOrUpdateSquaddie(
        OutOfBattleSquaddieService.new({
            id: campaignSquaddie.outOfBattleSquaddieId,
            attributeSheetId: campaignSquaddie.outOfBattleAttributeSheetId,
            affiliation: SquaddieAffiliation.PLAYER,
        })
    )
}

const placeCampaignSquaddieOnMap = ({
    inBattleSquaddieManager,
    coordinateMapCollectionManager,
    campaignSquaddie,
    coordinate,
    mapId,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    coordinateMapCollectionManager: CoordinateMapCollectionManager
    campaignSquaddie: CampaignSquaddie
    coordinate: OffsetCoordinate
    mapId: string
}): BattleSquaddieId => {
    const battleSquaddieId = inBattleSquaddieManager.createNewSquaddie({
        outOfBattleSquaddieId: campaignSquaddie.outOfBattleSquaddieId,
    })

    coordinateMapCollectionManager.addSquaddie({
        mapId,
        battleSquaddieId,
        coordinate,
    })
    return battleSquaddieId
}
