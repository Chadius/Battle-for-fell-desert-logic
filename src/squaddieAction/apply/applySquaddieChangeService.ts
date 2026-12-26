import type { InBattleSquaddieManager } from "../../squaddie/inBattle/inBattleSquaddieManager.js"

import type { CoordinateMapCollectionManager } from "../../coordinateMap/coordinateMapManager.js"
import type { SquaddieChange } from "../calculate/result/squaddieChange.js"
import { CoordinateMovePathService } from "../../coordinateMap/path/path.js"

export const ApplySquaddieChangeService = {
    applyChangesToSquaddies: ({
        inBattleSquaddieManager,
        squaddieChanges,
        map,
    }: {
        inBattleSquaddieManager: InBattleSquaddieManager
        squaddieChanges: SquaddieChange[]
        map?: {
            mapId: string
            manager: CoordinateMapCollectionManager
        }
    }) => {
        for (const squaddieChange of squaddieChanges) {
            applyChangeToSquaddie({
                inBattleSquaddieManager,
                squaddieChange,
                map,
            })
        }
    },
}

const applyChangeToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
    map,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
    map?: {
        mapId: string
        manager: CoordinateMapCollectionManager
    }
}) => {
    dispelConditionsResultToSquaddie({
        inBattleSquaddieManager,
        squaddieChange,
    })
    treatConditionsResultToSquaddie({ inBattleSquaddieManager, squaddieChange })
    applyConditionsAddResultToSquaddie({
        inBattleSquaddieManager,
        squaddieChange,
    })
    applyActionPointsResultToSquaddie({
        inBattleSquaddieManager,
        squaddieChange,
    })
    applyActionPointsRestorationResultToSquaddie({
        inBattleSquaddieManager,
        squaddieChange,
    })
    applyDamageResultToSquaddie({ inBattleSquaddieManager, squaddieChange })
    applyHealingResultToSquaddie({ inBattleSquaddieManager, squaddieChange })
    applyActionCooldownResultToSquaddie({
        inBattleSquaddieManager,
        squaddieChange,
    })
    applyActionUseResultToSquaddie({ inBattleSquaddieManager, squaddieChange })
    clearActionCooldownResultFromSquaddie({
        inBattleSquaddieManager,
        squaddieChange,
    })
    refundActionUseResultToSquaddie({ inBattleSquaddieManager, squaddieChange })
    applyMultipleAttackPenaltyResultToSquaddie({
        inBattleSquaddieManager,
        squaddieChange,
    })
    refundMultipleAttackPenaltyResultToSquaddie({
        inBattleSquaddieManager,
        squaddieChange,
    })
    moveSquaddie({ squaddieChange, map })
}

const applyActionPointsResultToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.actionPoints == undefined) return

    inBattleSquaddieManager.spendActionPoints({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        actionPoints: squaddieChange.actionPoints.spent,
    })
}

const applyActionPointsRestorationResultToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.actionPoints?.restore == undefined) return

    inBattleSquaddieManager.restoreActionPoints({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        actionPoints: squaddieChange.actionPoints.restore.net,
    })
}

const applyDamageResultToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.damage == undefined) return

    inBattleSquaddieManager.dealDamageToSquaddie({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        damage: {
            amount: squaddieChange.damage.raw,
            type: squaddieChange.damage.type,
        },
    })
}

const applyHealingResultToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.healing == undefined) return

    inBattleSquaddieManager.giveHealingToSquaddie({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        healing: squaddieChange.healing,
    })
}

const applyConditionsAddResultToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.conditionsAdded == undefined) return

    inBattleSquaddieManager.addConditionsToSquaddie({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        conditions: squaddieChange.conditionsAdded,
    })
}

const dispelConditionsResultToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.dispel == undefined) return

    inBattleSquaddieManager.dispelConditions({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        ...squaddieChange.dispel,
    })
}

const treatConditionsResultToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.treat == undefined) return

    inBattleSquaddieManager.treatConditions({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        ...squaddieChange.treat,
    })
}

const applyActionCooldownResultToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.cooldown == undefined) return

    inBattleSquaddieManager.recordCooldown({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        actionId: squaddieChange.cooldown.actionId,
        turnsRemaining: squaddieChange.cooldown.turnsRemaining,
    })
}

const applyActionUseResultToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.actionUse == undefined) return

    inBattleSquaddieManager.recordActionUse({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        actionId: squaddieChange.actionUse.actionId,
    })
}

const clearActionCooldownResultFromSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.cooldownCleared == undefined) return

    inBattleSquaddieManager.clearCooldown({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        actionId: squaddieChange.cooldownCleared.actionId,
    })
}

const refundActionUseResultToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.actionUseRefunded == undefined) return

    inBattleSquaddieManager.refundActionUse({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        actionId: squaddieChange.actionUseRefunded.actionId,
    })
}

const applyMultipleAttackPenaltyResultToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.multipleAttackPenalty == undefined) return

    inBattleSquaddieManager.incrementAttackContributionThisTurn({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        amount: squaddieChange.multipleAttackPenalty.contribution,
    })
}

const refundMultipleAttackPenaltyResultToSquaddie = ({
    inBattleSquaddieManager,
    squaddieChange,
}: {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieChange: SquaddieChange
}) => {
    if (squaddieChange.multipleAttackPenaltyRefunded == undefined) return

    inBattleSquaddieManager.refundAttackContributionThisTurn({
        battleSquaddieId: squaddieChange.battleSquaddieId,
        amount: squaddieChange.multipleAttackPenaltyRefunded.contribution,
    })
}

const moveSquaddie = ({
    squaddieChange,
    map,
}: {
    squaddieChange: SquaddieChange
    map?: {
        mapId: string
        manager: CoordinateMapCollectionManager
    }
}) => {
    if (map == undefined) return
    if (squaddieChange.movement == undefined) return

    map.manager.moveSquaddie({
        mapId: map.mapId,
        battleSquaddieId: squaddieChange.battleSquaddieId,
        coordinate: CoordinateMovePathService.getEndCoordinate(
            squaddieChange.movement.expectedPath
        ),
    })
}
