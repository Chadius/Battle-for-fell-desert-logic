import { beforeEach, describe, expect, it } from "vitest"
import { SimpleAggressorStrategy } from "./simpleAggressorStrategy.js"
import type { AiStrategyInput } from "../aiStrategy.js"
import { InBattleSquaddieManager } from "../../squaddie/inBattle/inBattleSquaddieManager.js"
import { InBattleSquaddieCollectionService } from "../../squaddie/inBattle/inBattleSquaddieCollection.js"
import { OutOfBattleSquaddieService } from "../../squaddie/outOfBattle/outOfBattleSquaddie.js"
import { OutOfBattleSquaddieTestSetup } from "../../testUtils/outOfBattleSquaddieTestSetup.js"
import { SquaddieAffiliation } from "../../affiliation/affiliation.js"
import { SquaddieActionManager } from "../../squaddieAction/squaddieActionManager.js"
import { SquaddieActionCollectionService } from "../../squaddieAction/squaddieActionCollection.js"
import {
    DEFAULT_MOVE_ACTION_ID,
    SquaddieActionService,
} from "../../squaddieAction/squaddieAction.js"
import { ActionRange } from "../../squaddieAction/actionRange.js"
import { DegreeOfSuccess } from "../../degreesOfSuccess/degreeOfSuccess.js"
import { ProficiencyType } from "../../proficiency/proficiencyLevel.js"
import { CoordinateMapCollectionManager } from "../../coordinateMap/coordinateMapManager.js"
import { CoordinateMapCollectionService } from "../../coordinateMap/coordinateMapCollection.js"
import { CoordinateMapService } from "../../coordinateMap/coordinateMap.js"
import type { BattleSquaddieId } from "../../squaddie/inBattle/battleSquaddieId.js"

describe("SimpleAggressorStrategy", () => {
    let strategy: SimpleAggressorStrategy
    let squaddieActionManager: SquaddieActionManager
    let inBattleSquaddieManager: InBattleSquaddieManager
    let coordinateMapCollectionManager: CoordinateMapCollectionManager
    let actorBattleSquaddieId: BattleSquaddieId
    let targetId: BattleSquaddieId
    const mapId = "test-map"
    const meleeAttackId = "melee-attack"

    const createMapWithProperties = (properties: string) => {
        let mapCollection = CoordinateMapCollectionService.new()
        mapCollection = CoordinateMapCollectionService.addOrUpdate({
            collection: mapCollection,
            map: CoordinateMapService.new({
                id: mapId,
                movementProperties: [properties],
            }),
        })
        coordinateMapCollectionManager = new CoordinateMapCollectionManager(
            mapCollection
        )
    }

    const buildManagers = () => {
        const { manager: outOfBattleSquaddieManager } =
            OutOfBattleSquaddieTestSetup.createManagerWithTestAttributeSheet({
                sheetId: "shared-sheet",
                attributeSheetOptions: {
                    distancePerAction: 2,
                    maxHitPoints: 10,
                },
            })

        const actorSquaddie = OutOfBattleSquaddieService.new({
            id: "actor",
            actionIds: [meleeAttackId],
            attributeSheetId: "shared-sheet",
            affiliation: SquaddieAffiliation.ENEMY,
        })
        outOfBattleSquaddieManager.addOrUpdateSquaddie(actorSquaddie)

        const targetSquaddie = OutOfBattleSquaddieService.new({
            id: "target",
            actionIds: [],
            attributeSheetId: "shared-sheet",
            affiliation: SquaddieAffiliation.PLAYER,
        })
        outOfBattleSquaddieManager.addOrUpdateSquaddie(targetSquaddie)

        const inBattleCollection = InBattleSquaddieCollectionService.new()
        inBattleSquaddieManager = new InBattleSquaddieManager(
            inBattleCollection,
            outOfBattleSquaddieManager
        )

        const { inBattleSquaddieId: actorInBattleId } =
            inBattleSquaddieManager.createNewSquaddie({
                outOfBattleSquaddieId: "actor",
            })
        actorBattleSquaddieId = {
            inBattleSquaddieId: actorInBattleId,
            outOfBattleSquaddieId: "actor",
        }

        const { inBattleSquaddieId: targetInBattleId } =
            inBattleSquaddieManager.createNewSquaddie({
                outOfBattleSquaddieId: "target",
            })
        targetId = {
            inBattleSquaddieId: targetInBattleId,
            outOfBattleSquaddieId: "target",
        }

        squaddieActionManager = new SquaddieActionManager(
            SquaddieActionCollectionService.new()
        )

        squaddieActionManager.addOrUpdate(
            SquaddieActionService.new({
                id: meleeAttackId,
                range: ActionRange.MELEE,
                affiliationRelationship: {
                    self: false,
                    foe: true,
                    friend: false,
                },
                proficiency: ProficiencyType.WEAPON_SIMPLE,
                effectOnActor: {
                    [DegreeOfSuccess.SUCCESS]: {
                        actionPoints: { spent: 1 },
                    },
                },
                effectOnTarget: {
                    [DegreeOfSuccess.SUCCESS]: {
                        damage: {
                            raw: 2,
                            targetProficiency: ProficiencyType.ARMOR,
                        },
                    },
                },
            })
        )
        squaddieActionManager.addOrUpdate(SquaddieActionService.defaultMove())
    }

    const buildInput = (): AiStrategyInput => ({
        actorBattleSquaddieId,
        inBattleSquaddieManager,
        squaddieActionManager,
        coordinateMapCollectionManager,
        mapId,
    })

    beforeEach(() => {
        strategy = new SimpleAggressorStrategy()
        buildManagers()
        createMapWithProperties("1 1 1 1 1")
    })

    it("attacks adjacent foe", () => {
        coordinateMapCollectionManager.addSquaddie({
            mapId,
            battleSquaddieId: actorBattleSquaddieId,
            coordinate: { row: 0, col: 0 },
        })
        coordinateMapCollectionManager.addSquaddie({
            mapId,
            battleSquaddieId: targetId,
            coordinate: { row: 0, col: 1 },
        })

        const result = strategy.decideAction(buildInput())

        expect(result).toBeDefined()
        expect(result!.action.id).toBe(meleeAttackId)
        expect(result!.actor).toEqual(actorBattleSquaddieId)
        expect(result!.targets).toEqual([targetId])
    })

    it("moves toward foe a few spaces away", () => {
        coordinateMapCollectionManager.addSquaddie({
            mapId,
            battleSquaddieId: actorBattleSquaddieId,
            coordinate: { row: 0, col: 0 },
        })
        coordinateMapCollectionManager.addSquaddie({
            mapId,
            battleSquaddieId: targetId,
            coordinate: { row: 0, col: 3 },
        })

        const result = strategy.decideAction(buildInput())

        expect(result).toBeDefined()
        expect(result!.action.id).toBe(DEFAULT_MOVE_ACTION_ID)
        expect(result!.actor).toEqual(actorBattleSquaddieId)
        expect(result!.action.decisions?.targetDestination).toEqual(
            expect.objectContaining({ row: 0, col: 2 })
        )
    })

    it("returns undefined when foe is too far for remaining AP", () => {
        coordinateMapCollectionManager.addSquaddie({
            mapId,
            battleSquaddieId: actorBattleSquaddieId,
            coordinate: { row: 0, col: 0 },
        })
        coordinateMapCollectionManager.addSquaddie({
            mapId,
            battleSquaddieId: targetId,
            coordinate: { row: 0, col: 4 },
        })

        inBattleSquaddieManager.spendActionPoints({
            battleSquaddieId: actorBattleSquaddieId,
            actionPoints: 2,
        })

        const result = strategy.decideAction(buildInput())

        expect(result).toBeUndefined()
    })

    it("returns undefined when a wall blocks the only path to the foe", () => {
        createMapWithProperties("1 X 1")
        coordinateMapCollectionManager.addSquaddie({
            mapId,
            battleSquaddieId: actorBattleSquaddieId,
            coordinate: { row: 0, col: 0 },
        })
        coordinateMapCollectionManager.addSquaddie({
            mapId,
            battleSquaddieId: targetId,
            coordinate: { row: 0, col: 2 },
        })

        const result = strategy.decideAction(buildInput())

        expect(result).toBeUndefined()
    })

    it("returns undefined when difficult terrain makes the path too costly", () => {
        createMapWithProperties("1 2 2 2 1")
        coordinateMapCollectionManager.addSquaddie({
            mapId,
            battleSquaddieId: actorBattleSquaddieId,
            coordinate: { row: 0, col: 0 },
        })
        coordinateMapCollectionManager.addSquaddie({
            mapId,
            battleSquaddieId: targetId,
            coordinate: { row: 0, col: 4 },
        })

        inBattleSquaddieManager.spendActionPoints({
            battleSquaddieId: actorBattleSquaddieId,
            actionPoints: 1,
        })

        const result = strategy.decideAction(buildInput())

        expect(result).toBeUndefined()
    })
})
