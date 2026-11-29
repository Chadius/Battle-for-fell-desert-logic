import type { AiStrategy, AiStrategyInput } from "../aiStrategy.js"
import type { ReadiedAction } from "../readiedAction.js"
import { CoordinateCalculator } from "../../coordinateMap/coordinateCalculator.js"
import { CoordinateMapAStarAdapter } from "../../coordinateMap/coordinateMapAStarAdapter.js"
import { AStarSearchService } from "../../aStarSearch/aStarSearch.js"
import {
    type CoordinateMovePath,
    CoordinateMovePathService,
} from "../../coordinateMap/path/path.js"
import { SquaddieAffiliationService } from "../../affiliation/affiliation.js"
import { SquaddieActionValidationService } from "../../squaddieAction/calculate/validity/squaddieActionValidationService.js"
import type { OffsetCoordinate } from "../../coordinateMap/offsetCoordinate.js"
import type { BattleSquaddieId } from "../../squaddie/inBattle/battleSquaddieId.js"
import type { AStarGraph } from "../../aStarSearch/aStarGraph.js"
import { DEFAULT_MOVE_ACTION_ID } from "../../squaddieAction/squaddieAction.js"

export class SimpleAggressorStrategy implements AiStrategy {
    decideAction(input: AiStrategyInput): ReadiedAction | undefined {
        const {
            actorIds: actorBattleSquaddieId,
            inBattleSquaddieManager,
            squaddieActionManager,
            coordinateMapCollectionManager,
            mapId,
        } = input

        const actorPosition =
            coordinateMapCollectionManager.getSquaddieCoordinate({
                mapId,
                battleSquaddieId: actorBattleSquaddieId,
            })
        if (
            actorPosition?.row == undefined ||
            actorPosition?.col == undefined
        ) {
            return undefined
        }
        const actorCoordinate: OffsetCoordinate = {
            row: actorPosition.row,
            col: actorPosition.col,
        }

        const { inBattleSquaddie } = inBattleSquaddieManager.getSquaddie(
            actorBattleSquaddieId
        )
        const actorAffiliation = inBattleSquaddieManager.getSquaddieAffiliation(
            actorBattleSquaddieId
        )

        const actionPoints = inBattleSquaddieManager.getActionPoints(
            actorBattleSquaddieId
        )
        const movementInfo = inBattleSquaddieManager.getSquaddieMovementInfo({
            battleSquaddieId: actorBattleSquaddieId,
        })

        const allOnMap =
            coordinateMapCollectionManager.getAllSquaddieCoordinatesOnMap(mapId)
        const hostiles = collectHostilesWithDistance({
            allOnMap,
            actorCoordinate: actorCoordinate,
            actorAffiliation,
            inBattleSquaddieManager,
        })

        if (hostiles.length === 0) return undefined

        hostiles.sort((a, b) => a.distance - b.distance)
        const nearest = hostiles[0]

        const attackAction = findValidAttackAction({
            actorBattleSquaddieId,
            naturalActionIds: inBattleSquaddie.actionIds.natural,
            nearestHostile: nearest.battleSquaddieId,
            inBattleSquaddieManager,
            squaddieActionManager,
            coordinateMapCollectionManager,
            mapId,
        })
        if (attackAction != undefined) return attackAction

        return findMoveTowardHostile({
            actorBattleSquaddieId,
            actorCoordinate: actorCoordinate,
            targetCoordinate: nearest.coordinate,
            remainingAP: actionPoints.current,
            movementPerAction: movementInfo.movementPointsPerAction,
            inBattleSquaddieManager,
            coordinateMapCollectionManager,
            mapId,
        })
    }
}

const collectHostilesWithDistance = ({
    allOnMap,
    actorCoordinate,
    actorAffiliation,
    inBattleSquaddieManager,
}: {
    allOnMap: {
        squaddieId: BattleSquaddieId
        coordinate: { row: number | undefined; col: number | undefined }
    }[]
    actorCoordinate: OffsetCoordinate
    actorAffiliation: ReturnType<
        typeof inBattleSquaddieManager.getSquaddieAffiliation
    >
    inBattleSquaddieManager: AiStrategyInput["inBattleSquaddieManager"]
}): {
    battleSquaddieId: BattleSquaddieId
    coordinate: OffsetCoordinate
    distance: number
}[] => {
    const result: {
        battleSquaddieId: BattleSquaddieId
        coordinate: OffsetCoordinate
        distance: number
    }[] = []

    for (const { squaddieId: battleSquaddieId, coordinate } of allOnMap) {
        if (coordinate.row == undefined || coordinate.col == undefined) continue
        if (inBattleSquaddieManager.isSquaddieDefeated(battleSquaddieId))
            continue

        const targetAffiliation =
            inBattleSquaddieManager.getSquaddieAffiliation(battleSquaddieId)
        if (
            SquaddieAffiliationService.areFriends({
                actor: actorAffiliation,
                target: targetAffiliation,
            })
        ) {
            continue
        }

        const targetCoordinate: OffsetCoordinate = {
            row: coordinate.row,
            col: coordinate.col,
        }
        result.push({
            battleSquaddieId,
            coordinate: targetCoordinate,
            distance: CoordinateCalculator.getDistanceBetween(
                actorCoordinate,
                targetCoordinate
            ),
        })
    }

    return result
}

const findValidAttackAction = ({
    actorBattleSquaddieId,
    naturalActionIds,
    nearestHostile,
    inBattleSquaddieManager,
    squaddieActionManager,
    coordinateMapCollectionManager,
    mapId,
}: {
    actorBattleSquaddieId: BattleSquaddieId
    naturalActionIds: string[]
    nearestHostile: BattleSquaddieId
    inBattleSquaddieManager: AiStrategyInput["inBattleSquaddieManager"]
    squaddieActionManager: AiStrategyInput["squaddieActionManager"]
    coordinateMapCollectionManager: AiStrategyInput["coordinateMapCollectionManager"]
    mapId: string
}): ReadiedAction | undefined => {
    for (const actionId of naturalActionIds) {
        if (!squaddieActionManager.has(actionId)) continue

        const validationResult = SquaddieActionValidationService.isActionValid({
            actor: actorBattleSquaddieId,
            action: { id: actionId },
            targets: [nearestHostile],
            managers: {
                inBattleSquaddieManager,
                squaddieActionManager,
                coordinateMapCollectionManager,
            },
            map: { mapId },
        })

        if (validationResult.isValid) {
            return {
                actor: actorBattleSquaddieId,
                targets: [nearestHostile],
                action: { id: actionId },
            }
        }
    }

    return undefined
}

const findMoveTowardHostile = ({
    actorBattleSquaddieId,
    actorCoordinate,
    targetCoordinate,
    remainingAP,
    movementPerAction,
    inBattleSquaddieManager,
    coordinateMapCollectionManager,
    mapId,
}: {
    actorBattleSquaddieId: BattleSquaddieId
    actorCoordinate: OffsetCoordinate
    targetCoordinate: OffsetCoordinate
    remainingAP: number
    movementPerAction: number
    inBattleSquaddieManager: AiStrategyInput["inBattleSquaddieManager"]
    coordinateMapCollectionManager: AiStrategyInput["coordinateMapCollectionManager"]
    mapId: string
}): ReadiedAction | undefined => {
    const maxRange = remainingAP * movementPerAction

    const straightLineDistance = CoordinateCalculator.getDistanceBetween(
        actorCoordinate,
        targetCoordinate
    )
    if (straightLineDistance > maxRange) return undefined

    const coordinateMap = coordinateMapCollectionManager.getMapById(mapId)
    const searchLimits =
        CoordinateMapAStarAdapter.getCoordinateMapSearchLimitsFromSquaddie({
            manager: inBattleSquaddieManager,
            battleSquaddieId: actorBattleSquaddieId,
        })
    const adapter = new CoordinateMapAStarAdapter({
        map: coordinateMap,
        searchLimits,
        inBattleSquaddieManager,
    })

    const path = AStarSearchService.search<
        OffsetCoordinate,
        CoordinateMovePath,
        AStarGraph<OffsetCoordinate, CoordinateMovePath>
    >({
        start: actorCoordinate,
        graph: adapter,
        stopCondition: (node) =>
            CoordinateCalculator.getDistanceBetween(node, targetCoordinate) <=
            1,
    })

    if (path == undefined) return undefined

    const moveCost = CoordinateMovePathService.getTotalMoveCost(path)
    const apCost = inBattleSquaddieManager.calculateActionPointsForMovement({
        battleSquaddieId: actorBattleSquaddieId,
        movementCost: moveCost,
    })

    if (apCost > remainingAP) return undefined

    const pathEndCoordinate = CoordinateMovePathService.getEndCoordinate(path)

    return {
        actor: actorBattleSquaddieId,
        targets: [actorBattleSquaddieId],
        action: {
            id: DEFAULT_MOVE_ACTION_ID,
            decisions: { targetDestination: pathEndCoordinate },
        },
    }
}
