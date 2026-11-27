import type { InBattleSquaddieManager } from "../../squaddie/inBattle/inBattleSquaddieManager.js"

import type { CoordinateMapCollectionManager } from "../../coordinateMap/coordinateMapManager.js"
import type { SquaddieActionResult } from "../calculate/result/squaddieActionResult.js"
import { CoordinateMovePathService } from "../../coordinateMap/path/path.js"

export const ApplyResultService = {
    applyResultsToSquaddies: ({
        inBattleSquaddieManager,
        results,
        map,
    }: {
        inBattleSquaddieManager: InBattleSquaddieManager
        results: SquaddieActionResult[]
        map?: {
            mapId: string
            manager: CoordinateMapCollectionManager
        }
    }) => {
        for (const result of results) {
            applyResultToSquaddie({ inBattleSquaddieManager, result, map })
        }
    },
}

const applyResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
    map,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
    map?: {
        mapId: string
        manager: CoordinateMapCollectionManager
    }
}) => {
    dispelConditionsResultToSquaddie({ inBattleSquaddieManager, result })
    treatConditionsResultToSquaddie({ inBattleSquaddieManager, result })
    applyConditionsAddResultToSquaddie({ inBattleSquaddieManager, result })
    applyActionPointsResultToSquaddie({ inBattleSquaddieManager, result })
    applyActionPointsRestorationResultToSquaddie({
        inBattleSquaddieManager,
        result,
    })
    applyDamageResultToSquaddie({ inBattleSquaddieManager, result })
    applyHealingResultToSquaddie({ inBattleSquaddieManager, result })
    applyActionCooldownResultToSquaddie({ inBattleSquaddieManager, result })
    applyActionUseResultToSquaddie({ inBattleSquaddieManager, result })
    clearActionCooldownResultFromSquaddie({ inBattleSquaddieManager, result })
    refundActionUseResultToSquaddie({ inBattleSquaddieManager, result })
    applyMultipleAttackPenaltyResultToSquaddie({
        inBattleSquaddieManager,
        result,
    })
    refundMultipleAttackPenaltyResultToSquaddie({
        inBattleSquaddieManager,
        result,
    })
    moveSquaddie({ result, map })
}

const applyActionPointsResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.actionPoints == undefined) return

    inBattleSquaddieManager.spendActionPoints({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        actionPoints: result.actionPoints.spent,
    })
}

const applyActionPointsRestorationResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.actionPoints?.restore == undefined) return

    inBattleSquaddieManager.restoreActionPoints({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        actionPoints: result.actionPoints.restore.net,
    })
}

const applyDamageResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.damage == undefined) return

    inBattleSquaddieManager.dealDamageToSquaddie({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        damage: {
            amount: result.damage.raw,
            type: result.damage.type,
        },
    })
}

const applyHealingResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.healing == undefined) return

    inBattleSquaddieManager.giveHealingToSquaddie({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        healing: result.healing,
    })
}

const applyConditionsAddResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.conditionsAdded == undefined) return

    inBattleSquaddieManager.addConditionsToSquaddie({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        conditions: result.conditionsAdded,
    })
}

const dispelConditionsResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.dispel == undefined) return

    inBattleSquaddieManager.dispelConditions({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        ...result.dispel,
    })
}

const treatConditionsResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.treat == undefined) return

    inBattleSquaddieManager.treatConditions({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        ...result.treat,
    })
}

const applyActionCooldownResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.cooldown == undefined) return

    inBattleSquaddieManager.recordCooldown({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        actionId: result.cooldown.actionId,
        turnsRemaining: result.cooldown.turnsRemaining,
    })
}

const applyActionUseResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.actionUse == undefined) return

    inBattleSquaddieManager.recordActionUse({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        actionId: result.actionUse.actionId,
    })
}

const clearActionCooldownResultFromSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.cooldownCleared == undefined) return

    inBattleSquaddieManager.clearCooldown({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        actionId: result.cooldownCleared.actionId,
    })
}

const refundActionUseResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.actionUseRefunded == undefined) return

    inBattleSquaddieManager.refundActionUse({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        actionId: result.actionUseRefunded.actionId,
    })
}

const applyMultipleAttackPenaltyResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.multipleAttackPenalty == undefined) return

    inBattleSquaddieManager.incrementAttackContributionThisTurn({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        amount: result.multipleAttackPenalty.contribution,
    })
}

const refundMultipleAttackPenaltyResultToSquaddie = ({
    inBattleSquaddieManager,
    result,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    result: SquaddieActionResult
}) => {
    if (result.multipleAttackPenaltyRefunded == undefined) return

    inBattleSquaddieManager.refundAttackContributionThisTurn({
        battleSquaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        amount: result.multipleAttackPenaltyRefunded.contribution,
    })
}

const moveSquaddie = ({
    result,
    map,
}: {
    result: SquaddieActionResult
    map?: {
        mapId: string
        manager: CoordinateMapCollectionManager
    }
}) => {
    if (map == undefined) return
    if (result.movement == undefined) return

    map.manager.moveSquaddie({
        mapId: map.mapId,
        squaddieId: {
            inBattleSquaddieId: result.inBattleSquaddieId,
            outOfBattleSquaddieId: result.outOfBattleSquaddieId,
        },
        coordinate: CoordinateMovePathService.getEndCoordinate(
            result.movement.expectedPath
        ),
    })
}
