import { CoordinateCalculator } from "./coordinateCalculator.js"
import { type CoordinateMap, CoordinateMapService } from "./coordinateMap.js"
import type { AStarGraph } from "../aStarSearch/aStarGraph.js"
import {
    type CoordinateMovePath,
    CoordinateMovePathMoveType,
    CoordinateMovePathService,
} from "./path/path.js"
import {
    type CoordinatePathMap,
    CoordinatePathMapService,
} from "./mapTransposition/coordinatePathMap.js"
import type { InBattleSquaddieManager } from "../squaddie/inBattle/inBattleSquaddieManager.js"
import { SquaddieConditionType } from "../proficiency/squaddieCondition.js"
import {
    type OffsetCoordinate,
    OffsetCoordinateService,
} from "./offsetCoordinate.js"
import {
    SquaddieAffiliationService,
    type TSquaddieAffiliation,
} from "../affiliation/affiliation.js"
import type { BattleSquaddieId } from "../squaddie/inBattle/battleSquaddieId.js"

export interface CoordinateMapSearchLimits {
    maximumMoveCost?: number
    minimumDistance?: number
    skipOverPits?: boolean
    moveThroughWalls?: boolean
    stopOnSquaddies?: boolean
    reduceMoveCosts?: boolean
    searchingSquaddie?: {
        battleSquaddieId: BattleSquaddieId
        affiliation: TSquaddieAffiliation
    }
}

export class CoordinateMapAStarAdapter
    implements AStarGraph<OffsetCoordinate, CoordinateMovePath>
{
    map: CoordinateMap
    coordinatePathMap: CoordinatePathMap
    searchLimits?: CoordinateMapSearchLimits
    inBattleSquaddieManager?: InBattleSquaddieManager

    constructor({
        map,
        searchLimits,
        inBattleSquaddieManager,
    }: {
        map: CoordinateMap
        searchLimits?: CoordinateMapSearchLimits
        inBattleSquaddieManager?: InBattleSquaddieManager
    }) {
        this.searchLimits = { ...searchLimits }
        this.map = map
        this.coordinatePathMap = CoordinatePathMapService.new({
            id: "search",
            map: this.map,
        })
        this.inBattleSquaddieManager = inBattleSquaddieManager
    }

    static getCoordinateMapSearchLimitsFromSquaddie({
        manager,
        battleSquaddieId,
    }: {
        manager: InBattleSquaddieManager
        battleSquaddieId: BattleSquaddieId
    }): CoordinateMapSearchLimits {
        const moveLimits = manager.getSquaddieMovementInfo({
            battleSquaddieId,
        })

        const hustleConditionAmount =
            manager.calculateConditionAmountForSquaddie({
                battleSquaddieId,
                conditionType: SquaddieConditionType.HUSTLE,
            })

        const affiliation = manager.getSquaddieAffiliation(battleSquaddieId)

        return {
            maximumMoveCost: moveLimits.maximumMovementCost,
            moveThroughWalls: moveLimits.moveThroughWalls,
            skipOverPits: moveLimits.skipOverPits,
            stopOnSquaddies: moveLimits.stopOnSquaddies,
            reduceMoveCosts:
                moveLimits.reduceMoveCosts || hustleConditionAmount > 0,
            searchingSquaddie: {
                battleSquaddieId,
                affiliation,
            },
        }
    }

    getNeighbors(node: OffsetCoordinate) {
        return CoordinateCalculator.getAllNeighbors(node).filter(
            (coordinate: OffsetCoordinate) =>
                CoordinateMapService.isCoordinateOnMap({
                    map: this.map,
                    coordinate,
                })
        )
    }

    canMoveTo({
        totalCost,
        to,
    }: {
        from: OffsetCoordinate
        to: OffsetCoordinate
        cost: number
        totalCost: number
    }): boolean {
        if (
            CoordinateMapService.isAPit({
                map: this.map,
                coordinate: to,
            }) &&
            !this.searchLimits?.skipOverPits
        ) {
            return false
        }
        if (
            CoordinateMapService.isAWall({
                map: this.map,
                coordinate: to,
            }) &&
            !this.searchLimits?.moveThroughWalls
        ) {
            return false
        }

        if (
            this.canMoveToSquaddieLocation({ coordinate: to }).blockedBySquaddie
        ) {
            return false
        }

        return !(
            this.searchLimits?.maximumMoveCost != undefined &&
            totalCost > this.searchLimits?.maximumMoveCost
        )
    }

    getMovementCost(coordinate: OffsetCoordinate) {
        if (
            CoordinateMapService.isAWall({
                map: this.map,
                coordinate,
            }) &&
            this.searchLimits?.moveThroughWalls
        ) {
            return 1
        }

        const defaultMoveCost =
            this.map.coordinates[coordinate.row]?.[coordinate.col]?.movementCost
        if (
            defaultMoveCost != undefined &&
            this.searchLimits?.reduceMoveCosts
        ) {
            return 1
        }
        return defaultMoveCost
    }

    generateNodeKey(node: OffsetCoordinate) {
        return `${node.row},${node.col}`
    }

    compareNodes(
        a: { node: OffsetCoordinate; cost: number },
        b: { node: OffsetCoordinate; cost: number }
    ) {
        return a.cost - b.cost
    }

    isPathValidToStop({
        currentNode,
    }: {
        currentNode: OffsetCoordinate
        path: CoordinateMovePath
    }): boolean {
        if (this.searchLimits?.stopOnSquaddies) {
            return !this.map.coordinatesSquaddiesCannotStopOn.has(
                OffsetCoordinateService.coordinateToKey(currentNode)
            )
        }
        return CoordinateMapService.canSquaddieStopAtCoordinate({
            map: this.map,
            coordinate: currentNode,
            battleSquaddieId:
                this.searchLimits?.searchingSquaddie?.battleSquaddieId,
        })
    }

    createPath(node: OffsetCoordinate): CoordinateMovePath {
        CoordinatePathMapService.add({
            coordinatePathMap: this.coordinatePathMap,
            currentCoordinate: node,
            previousCoordinate: undefined,
        })

        CoordinatePathMapService.extendPath({
            coordinatePathMap: this.coordinatePathMap,
            ...node,
            map: this.map,
            moveType: CoordinateMovePathMoveType.START,
        })

        return CoordinatePathMapService.getPath({
            coordinatePathMap: this.coordinatePathMap,
            ...node,
        })!
    }

    extendPath({
        path,
        neighbor,
        moveCost,
    }: {
        path: CoordinateMovePath
        neighbor: OffsetCoordinate
        moveCost: number
    }): CoordinateMovePath {
        CoordinatePathMapService.add({
            coordinatePathMap: this.coordinatePathMap,
            currentCoordinate: neighbor,
            previousCoordinate:
                CoordinateMovePathService.getEndCoordinate(path),
            moveCost,
        })

        CoordinatePathMapService.extendPath({
            coordinatePathMap: this.coordinatePathMap,
            ...neighbor,
            map: this.map,
            moveType: CoordinateMovePathMoveType.WALK,
        })

        return CoordinatePathMapService.getPath({
            coordinatePathMap: this.coordinatePathMap,
            ...neighbor,
        })!
    }

    postProcess({ path: _ }: { path: CoordinateMovePath | undefined }): void {
        for (const key of this.map.coordinatesSquaddiesCannotStopOn.values()) {
            const { row, col } = OffsetCoordinateService.keyToCoordinate(key)
            CoordinatePathMapService.deletePath({
                coordinatePathMap: this.coordinatePathMap,
                row,
                col,
            })
        }

        const locationsWithSquaddiesCannotStopOn =
            this.getLocationsWithSquaddiesCannotStopOn()

        for (const info of locationsWithSquaddiesCannotStopOn) {
            CoordinatePathMapService.deletePath({
                coordinatePathMap: this.coordinatePathMap,
                row: info.coordinate.row!,
                col: info.coordinate.col!,
            })
        }

        this.deletePathsShorterThanMinimumDistance()
    }

    private deletePathsShorterThanMinimumDistance(): void {
        const minimumDistance = this.searchLimits?.minimumDistance
        if (minimumDistance == undefined) return

        for (const [, visited] of this.coordinatePathMap.visitedCoordinates) {
            const path = visited.cachedMovePath
            if (path == undefined) continue
            const tilesMoved = path.steps.length - 1
            if (tilesMoved < minimumDistance) {
                CoordinatePathMapService.deletePath({
                    coordinatePathMap: this.coordinatePathMap,
                    row: visited.row,
                    col: visited.col,
                })
            }
        }
    }

    private getLocationsWithSquaddiesCannotStopOn() {
        if (this.searchLimits?.stopOnSquaddies) return []
        return CoordinateMapService.getAllSquaddieCoordinatesOnMap(
            this.map
        ).filter(
            (info) =>
                info.coordinate.row != undefined &&
                info.coordinate.col != undefined
        )
    }

    private canMoveToSquaddieLocation({
        coordinate,
    }: {
        coordinate: OffsetCoordinate
    }): { blockedBySquaddie: boolean } {
        const defaultValue = { blockedBySquaddie: false }

        if (!this.inBattleSquaddieManager) return defaultValue
        const searchingSquaddie = this.searchLimits?.searchingSquaddie
        if (searchingSquaddie == undefined) return defaultValue

        const occupyingSquaddieId =
            CoordinateMapService.getSquaddieAtCoordinate({
                map: this.map,
                coordinate,
            })
        if (!occupyingSquaddieId) return defaultValue

        const elusiveCondition =
            this.inBattleSquaddieManager.calculateConditionAmountForSquaddie({
                battleSquaddieId: searchingSquaddie.battleSquaddieId,
                conditionType: SquaddieConditionType.ELUSIVE,
            })
        if (elusiveCondition > 0) return defaultValue

        const squaddieInfo =
            this.inBattleSquaddieManager?.getSquaddie(occupyingSquaddieId)

        if (!squaddieInfo) return defaultValue

        const otherAffiliation =
            this.inBattleSquaddieManager.getSquaddieAffiliation(
                occupyingSquaddieId
            )
        const otherSquaddieIsFriendly = SquaddieAffiliationService.areFriends({
            actor: searchingSquaddie.affiliation,
            target: otherAffiliation,
        })

        return {
            blockedBySquaddie: !otherSquaddieIsFriendly,
        }
    }
}
