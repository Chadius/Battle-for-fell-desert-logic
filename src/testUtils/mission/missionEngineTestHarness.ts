import { MissionEngine } from "../../mission/missionEngine/missionEngine.js"
import { MissionManager } from "../../mission/missionManager.js"
import {
    MissionStateService,
    type SerializedMissionState,
} from "../../mission/missionState.js"
import type { SerializedCoordinateMap } from "../../coordinateMap/coordinateMap.js"
import { CoordinateMapService } from "../../coordinateMap/coordinateMap.js"
import { CoordinateMapCollectionManager } from "../../coordinateMap/coordinateMapManager.js"
import { CoordinateMapCollectionService } from "../../coordinateMap/coordinateMapCollection.js"
import type { BattleSquaddieId } from "../../squaddie/inBattle/battleSquaddieId.js"
import { InBattleSquaddieManager } from "../../squaddie/inBattle/inBattleSquaddieManager.js"
import { InBattleSquaddieCollectionService } from "../../squaddie/inBattle/inBattleSquaddieCollection.js"
import { OutOfBattleSquaddieManager } from "../../squaddie/outOfBattle/outOfBattleSquaddieManager.js"
import { OutOfBattleSquaddieCollectionService } from "../../squaddie/outOfBattle/outOfBattleSquaddieCollection.js"
import { OutOfBattleSquaddieAttributeSheetCollectionService } from "../../squaddie/outOfBattle/outOfBattleSquaddieAttributeSheetCollection.js"
import type { SerializedOutOfBattleSquaddieAttributeSheet } from "../../squaddie/outOfBattle/outOfBattleSquaddieAttributeSheet.js"
import { OutOfBattleSquaddieAttributeSheetService } from "../../squaddie/outOfBattle/outOfBattleSquaddieAttributeSheet.js"
import {
    OutOfBattleSquaddieService,
    type SerializedOutOfBattleSquaddie,
} from "../../squaddie/outOfBattle/outOfBattleSquaddie.js"
import { SquaddieActionManager } from "../../squaddieAction/squaddieActionManager.js"
import { SquaddieActionCollectionService } from "../../squaddieAction/squaddieActionCollection.js"
import {
    HowToDetermineDegreeOfSuccess,
    type SerializedSquaddieAction,
    type SquaddieAction,
    SquaddieActionService,
} from "../../squaddieAction/squaddieAction.js"
import { SquaddieAffiliation } from "../../affiliation/affiliation.js"
import { AttributeScore } from "../../proficiency/attributeScore.js"
import { ProficiencyType } from "../../proficiency/proficiencyLevel.js"
import { ActionRange } from "../../squaddieAction/actionRange.js"
import { DegreeOfSuccess } from "../../degreesOfSuccess/degreeOfSuccess.js"
import { CoordinateGeneratorShape } from "../../coordinateMap/shape.js"
import type { RollGenerator } from "../../squaddieAction/calculate/roll/rollGenerator.js"
import {
    type MissionObjective,
    MissionObjectiveService,
} from "../../mission/missionObjective.js"
import { MissionObjectiveRewardService } from "../../mission/missionObjectiveReward.js"
import { MissionObjectiveCriteriaService } from "../../mission/missionObjectiveCriteria.js"
import {
    SquaddieConditionDecaysAt,
    SquaddieConditionService,
    SquaddieConditionSource,
    SquaddieConditionType,
} from "../../proficiency/squaddieCondition.js"
import { MissionDeploymentService } from "../../mission/missionDeployment.js"
import type { Movie } from "../../movie/movie.js"
import { MovieManager } from "../../movie/movieManager.js"
import { TurnControllerType } from "../../mission/turnController.js"
import { SquaddieIdConverterService } from "../../squaddie/idConverterService.js"

export const MissionEngineTestHarnessIds = {
    mapId: "test-harness-map",
    missionStateId: "test-harness-mission",
    lini: {
        outOfBattleSquaddieId: "lini",
        attributeSheetId: "lini-attribute-sheet",
        deploymentCoordinate: { row: 0, col: 0 },
        adjacentCoordinate: { row: 0, col: 1 },
        scimitarActionId: "lini-scimitar",
        blessingActionId: "lini-blessing",
        healActionId: "lini-heal",
        solarSphereActionId: "lini-solar-sphere",
        limitedBlastActionId: "lini-limited-blast",
        limitedMissionActionId: "lini-limited-mission-blast",
    },
    slitherDemon: {
        outOfBattleSquaddieId: "slither-demon",
        attributeSheetId: "slither-demon-attribute-sheet",
        clawActionId: "slither-demon-claw",
    },
    objectives: {
        defeatAllEnemies: "missionObjectiveDefeatAllEnemies",
        defeatAllPlayers: "missionObjectiveDefeatAllPlayers",
    },
} as const

interface TestMissionSetup {
    missionManager: MissionManager
    liniSquaddieId: BattleSquaddieId
    slitherDemonSquaddieId: BattleSquaddieId
}

export class MissionEngineTestHarness extends MissionEngine {
    private readonly liniSquaddieId: BattleSquaddieId
    private readonly slitherDemonSquaddieId: BattleSquaddieId

    constructor(rollGenerator?: RollGenerator) {
        const { missionManager, liniSquaddieId, slitherDemonSquaddieId } =
            MissionEngineTestHarness.createTestMissionSetup()
        super(missionManager, rollGenerator)
        this.liniSquaddieId = liniSquaddieId
        this.slitherDemonSquaddieId = slitherDemonSquaddieId
        missionManager.deployRequiredSquaddies()
    }

    private static createTestMissionSetup(): TestMissionSetup {
        const coordinateMapCollectionManager =
            MissionEngineTestHarness.createCoordinateMapCollectionManager()
        const squaddieActionManager =
            MissionEngineTestHarness.createSquaddieActionManager()
        const outOfBattleSquaddieManager =
            MissionEngineTestHarness.createOutOfBattleSquaddieManager()
        const {
            inBattleSquaddieManager,
            liniSquaddieId,
            slitherDemonSquaddieId,
        } = MissionEngineTestHarness.createInBattleSquaddieManager(
            outOfBattleSquaddieManager
        )

        const missionState = MissionEngineTestHarness.createMissionState()

        const missionManager = new MissionManager({
            missionState,
            inBattleSquaddieManager,
            coordinateMapCollectionManager,
            squaddieActionManager,
        })

        missionManager.deployRequiredSquaddies()

        return {
            missionManager,
            liniSquaddieId,
            slitherDemonSquaddieId,
        }
    }

    static serializeMissionState(): SerializedMissionState {
        return MissionStateService.serialize(
            MissionEngineTestHarness.createMissionState()
        )
    }

    serializeCurrentMissionState(): SerializedMissionState {
        return MissionStateService.serialize(this.missionManager!.missionState!)
    }

    static serializeSquaddies(): SerializedOutOfBattleSquaddie[] {
        return MissionEngineTestHarness.createOutOfBattleSquaddieManager().serializeSquaddies()
    }

    static serializeAttributeSheets(): SerializedOutOfBattleSquaddieAttributeSheet[] {
        return MissionEngineTestHarness.createOutOfBattleSquaddieManager().serializeAttributeSheets()
    }

    static serializeMaps(): SerializedCoordinateMap[] {
        return MissionEngineTestHarness.createCoordinateMapCollectionManager().serialize()
    }

    static serializeActions(): SerializedSquaddieAction[] {
        return MissionEngineTestHarness.createSquaddieActionManager().serialize()
    }

    static serializedAction(actionId: string): SerializedSquaddieAction {
        const serializedSquaddieAction =
            MissionEngineTestHarness.serializeActions().find(
                (candidate) => candidate.id === actionId
            )
        if (serializedSquaddieAction == undefined)
            throw new Error(
                `[MissionEngineTestHarness.serializedAction]: no action ${actionId}`
            )
        return serializedSquaddieAction
    }

    private static createMissionState() {
        return MissionStateService.new({
            id: MissionEngineTestHarnessIds.missionStateId,
            mapId: MissionEngineTestHarnessIds.mapId,
            objectives: MissionEngineTestHarness.createMissionObjectives(),
            deployments: {
                required: [
                    MissionDeploymentService.new({
                        id: "lini",
                        outOfBattleSquaddieId:
                            MissionEngineTestHarnessIds.lini
                                .outOfBattleSquaddieId,
                        coordinates: [
                            MissionEngineTestHarnessIds.lini
                                .deploymentCoordinate,
                        ],
                    }),
                    MissionDeploymentService.new({
                        id: "slither-demon",
                        outOfBattleSquaddieId:
                            MissionEngineTestHarnessIds.slitherDemon
                                .outOfBattleSquaddieId,
                        coordinates: [{ row: 3, col: 4 }],
                    }),
                ],
            },
        })
    }

    private static readonly createMissionObjectives =
        (): MissionObjective[] => {
            const missionObjectiveDefeatAllEnemies: MissionObjective =
                MissionObjectiveService.new({
                    id: "missionObjectiveDefeatAllEnemies",
                    rewards: [
                        MissionObjectiveRewardService.newMissionEndsReward(),
                    ],
                    criteria: [
                        MissionObjectiveCriteriaService.newAllSquaddiesDefeatedCriteria(
                            {
                                affiliations: [SquaddieAffiliation.ENEMY],
                            }
                        ),
                    ],
                })

            const missionObjectiveDefeatAllPlayers: MissionObjective =
                MissionObjectiveService.new({
                    id: "missionObjectiveDefeatAllPlayers",
                    rewards: [
                        MissionObjectiveRewardService.newMissionFailureReward(),
                    ],
                    criteria: [
                        MissionObjectiveCriteriaService.newAllSquaddiesDefeatedCriteria(
                            {
                                affiliations: [SquaddieAffiliation.PLAYER],
                            }
                        ),
                    ],
                })
            return [
                missionObjectiveDefeatAllEnemies,
                missionObjectiveDefeatAllPlayers,
            ]
        }

    private static createCoordinateMapCollectionManager(): CoordinateMapCollectionManager {
        const movementProperties = [
            "1 1 2 1 1",
            " 1 - 1 X 1",
            "1 1 1 1 2",
            " 2 1 - 1 1",
        ]

        const coordinateMap = CoordinateMapService.new({
            id: MissionEngineTestHarnessIds.mapId,
            movementProperties,
        })

        const manager = new CoordinateMapCollectionManager(
            CoordinateMapCollectionService.new()
        )
        manager.addOrUpdate({ map: coordinateMap })
        return manager
    }

    private static createSquaddieActionManager(): SquaddieActionManager {
        const manager = new SquaddieActionManager(
            SquaddieActionCollectionService.new()
        )

        manager.addOrUpdate(MissionEngineTestHarness.createScimitarAction())
        manager.addOrUpdate(MissionEngineTestHarness.createBlessingAction())
        manager.addOrUpdate(MissionEngineTestHarness.createHealAction())
        manager.addOrUpdate(MissionEngineTestHarness.createSolarSphereAction())
        manager.addOrUpdate(MissionEngineTestHarness.createLimitedBlastAction())
        manager.addOrUpdate(
            MissionEngineTestHarness.createLimitedMissionAction()
        )
        manager.addOrUpdate(MissionEngineTestHarness.createClawAction())
        SquaddieActionService.defaultActions().forEach((squaddieAction) =>
            manager.addOrUpdate(squaddieAction)
        )

        return manager
    }

    private static createScimitarAction(): SquaddieAction {
        return SquaddieActionService.new({
            id: MissionEngineTestHarnessIds.lini.scimitarActionId,
            attribute: AttributeScore.BODY,
            proficiency: ProficiencyType.WEAPON_MARTIAL,
            range: ActionRange.MELEE,
            shape: CoordinateGeneratorShape.BLOOM,
            affiliationRelationship: {
                self: false,
                foe: true,
                friend: false,
            },
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {
                    actionPoints: { spent: 1 },
                },
            },
            effectOnTarget: {
                [DegreeOfSuccess.FAILURE]: {},
                [DegreeOfSuccess.SUCCESS]: {
                    damage: {
                        raw: 2,
                        targetProficiency: ProficiencyType.ARMOR,
                    },
                },
                [DegreeOfSuccess.CRITICAL]: {
                    damage: {
                        raw: 4,
                        targetProficiency: ProficiencyType.ARMOR,
                    },
                },
            },
        })
    }

    private static createBlessingAction(): SquaddieAction {
        return SquaddieActionService.new({
            id: MissionEngineTestHarnessIds.lini.blessingActionId,
            attribute: AttributeScore.SOUL,
            proficiency: ProficiencyType.SKILL_SOUL,
            range: ActionRange.SHORT,
            shape: CoordinateGeneratorShape.BLOOM,
            cooldownTurns: 2,
            affiliationRelationship: {
                self: true,
                foe: false,
                friend: true,
            },
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {
                    actionPoints: { spent: 2 },
                },
            },
            effectOnTarget: {
                [DegreeOfSuccess.SUCCESS]: {
                    conditions: {
                        add: [
                            SquaddieConditionService.new({
                                type: SquaddieConditionType.ARMOR,
                                amount: { amount: 1 },
                                duration: {
                                    duration: 2,
                                    decaysAt:
                                        SquaddieConditionDecaysAt.TURN_END,
                                },
                                source: SquaddieConditionSource.SPIRITUAL,
                            }),
                        ],
                    },
                },
            },
        })
    }

    private static createHealAction(): SquaddieAction {
        return SquaddieActionService.new({
            id: MissionEngineTestHarnessIds.lini.healActionId,
            attribute: AttributeScore.SOUL,
            proficiency: ProficiencyType.SKILL_SOUL,
            range: ActionRange.MELEE,
            shape: CoordinateGeneratorShape.BLOOM,
            affiliationRelationship: {
                self: true,
                foe: false,
                friend: true,
            },
            howToDetermineDegreeOfSuccess:
                HowToDetermineDegreeOfSuccess.AUTOMATIC_SUCCESS,
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {
                    actionPoints: { spent: 1 },
                },
            },
            effectOnTarget: {
                [DegreeOfSuccess.SUCCESS]: {
                    healing: {
                        raw: 2,
                    },
                },
            },
        })
    }

    private static createSolarSphereAction(): SquaddieAction {
        return SquaddieActionService.new({
            id: MissionEngineTestHarnessIds.lini.solarSphereActionId,
            attribute: AttributeScore.SOUL,
            proficiency: ProficiencyType.SKILL_SOUL,
            range: ActionRange.MEDIUM,
            shape: CoordinateGeneratorShape.BLOOM,
            areaOfEffectSize: 0,
            aimCoordinateRequiresTarget: true,
            affiliationRelationship: {
                self: false,
                foe: true,
                friend: false,
            },
            howToDetermineDegreeOfSuccess:
                HowToDetermineDegreeOfSuccess.TARGETS_ROLL_TO_RESIST,
            multipleAttackPenalty: { applies: false, contribution: 0 },
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {
                    actionPoints: { spent: 2 },
                },
            },
            effectOnTarget: {
                [DegreeOfSuccess.CRITICAL]: {},
                [DegreeOfSuccess.SUCCESS]: {
                    damage: {
                        raw: 1,
                        targetProficiency: ProficiencyType.SKILL_SOUL,
                    },
                },
                [DegreeOfSuccess.FAILURE]: {
                    damage: {
                        raw: 2,
                        targetProficiency: ProficiencyType.SKILL_SOUL,
                    },
                    conditions: {
                        add: [
                            SquaddieConditionService.new({
                                type: SquaddieConditionType.SLOWED,
                                amount: { amount: 1 },
                                duration: {
                                    duration: 1,
                                    decaysAt:
                                        SquaddieConditionDecaysAt.TURN_END,
                                },
                                source: SquaddieConditionSource.SPIRITUAL,
                            }),
                        ],
                    },
                },
                [DegreeOfSuccess.BOTCH]: {
                    damage: {
                        raw: 4,
                        targetProficiency: ProficiencyType.SKILL_SOUL,
                    },
                    conditions: {
                        add: [
                            SquaddieConditionService.new({
                                type: SquaddieConditionType.SLOWED,
                                amount: { amount: 3 },
                                duration: {
                                    duration: 1,
                                    decaysAt:
                                        SquaddieConditionDecaysAt.TURN_END,
                                },
                                source: SquaddieConditionSource.SPIRITUAL,
                            }),
                        ],
                    },
                },
            },
        })
    }

    private static createLimitedBlastAction(): SquaddieAction {
        return SquaddieActionService.new({
            id: MissionEngineTestHarnessIds.lini.limitedBlastActionId,
            usesPerTurn: 1,
            range: ActionRange.MELEE,
            shape: CoordinateGeneratorShape.BLOOM,
            affiliationRelationship: {
                self: true,
                foe: false,
                friend: false,
            },
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {
                    actionPoints: { spent: 1 },
                },
            },
            effectOnTarget: {
                [DegreeOfSuccess.SUCCESS]: {
                    conditions: {
                        add: [
                            SquaddieConditionService.new({
                                type: SquaddieConditionType.ARMOR,
                                amount: { amount: 1 },
                                duration: {
                                    duration: 1,
                                    decaysAt:
                                        SquaddieConditionDecaysAt.TURN_END,
                                },
                                source: SquaddieConditionSource.SPIRITUAL,
                            }),
                        ],
                    },
                },
            },
        })
    }

    private static createLimitedMissionAction(): SquaddieAction {
        return SquaddieActionService.new({
            id: MissionEngineTestHarnessIds.lini.limitedMissionActionId,
            usesPerMission: 2,
            range: ActionRange.MELEE,
            shape: CoordinateGeneratorShape.BLOOM,
            affiliationRelationship: {
                self: true,
                foe: false,
                friend: false,
            },
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {
                    actionPoints: { spent: 1 },
                },
            },
        })
    }

    private static createClawAction(): SquaddieAction {
        return SquaddieActionService.new({
            id: MissionEngineTestHarnessIds.slitherDemon.clawActionId,
            attribute: AttributeScore.BODY,
            proficiency: ProficiencyType.WEAPON_NATURAL,
            range: ActionRange.MELEE,
            shape: CoordinateGeneratorShape.BLOOM,
            affiliationRelationship: {
                self: false,
                foe: true,
                friend: false,
            },
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {
                    actionPoints: { spent: 1 },
                },
            },
            effectOnTarget: {
                [DegreeOfSuccess.FAILURE]: {},
                [DegreeOfSuccess.SUCCESS]: {
                    damage: {
                        raw: 1,
                        targetProficiency: ProficiencyType.ARMOR,
                    },
                },
                [DegreeOfSuccess.CRITICAL]: {
                    damage: {
                        raw: 2,
                        targetProficiency: ProficiencyType.ARMOR,
                    },
                },
            },
        })
    }

    private static createOutOfBattleSquaddieManager(): OutOfBattleSquaddieManager {
        const manager = new OutOfBattleSquaddieManager(
            OutOfBattleSquaddieCollectionService.new(),
            OutOfBattleSquaddieAttributeSheetCollectionService.new()
        )

        const liniAttributeSheet = OutOfBattleSquaddieAttributeSheetService.new(
            {
                id: MissionEngineTestHarnessIds.lini.attributeSheetId,
                maxHitPoints: 5,
                movement: {
                    movementPointsPerAction: 2,
                },
                attributeScores: {
                    [AttributeScore.BODY]: 1,
                    [AttributeScore.MIND]: 0,
                    [AttributeScore.SOUL]: 1,
                },
                rank: 1,
                sneakAttackDamage: 1,
            }
        )
        manager.addOrUpdateAttributeSheet(liniAttributeSheet)

        const liniSquaddie = OutOfBattleSquaddieService.new({
            id: MissionEngineTestHarnessIds.lini.outOfBattleSquaddieId,
            attributeSheetId: MissionEngineTestHarnessIds.lini.attributeSheetId,
            actionIds: [
                MissionEngineTestHarnessIds.lini.scimitarActionId,
                MissionEngineTestHarnessIds.lini.blessingActionId,
                MissionEngineTestHarnessIds.lini.healActionId,
                MissionEngineTestHarnessIds.lini.solarSphereActionId,
                MissionEngineTestHarnessIds.lini.limitedBlastActionId,
                MissionEngineTestHarnessIds.lini.limitedMissionActionId,
            ],
            affiliation: SquaddieAffiliation.PLAYER,
        })
        manager.addOrUpdateSquaddie(liniSquaddie)

        const slitherDemonAttributeSheet =
            OutOfBattleSquaddieAttributeSheetService.new({
                id: MissionEngineTestHarnessIds.slitherDemon.attributeSheetId,
                maxHitPoints: 3,
                movement: {
                    movementPointsPerAction: 2,
                },
                attributeScores: {
                    [AttributeScore.BODY]: 0,
                    [AttributeScore.MIND]: -1,
                    [AttributeScore.SOUL]: -1,
                },
                rank: 0,
            })
        manager.addOrUpdateAttributeSheet(slitherDemonAttributeSheet)

        const slitherDemonSquaddie = OutOfBattleSquaddieService.new({
            id: MissionEngineTestHarnessIds.slitherDemon.outOfBattleSquaddieId,
            attributeSheetId:
                MissionEngineTestHarnessIds.slitherDemon.attributeSheetId,
            actionIds: [MissionEngineTestHarnessIds.slitherDemon.clawActionId],
            affiliation: SquaddieAffiliation.ENEMY,
        })
        manager.addOrUpdateSquaddie(slitherDemonSquaddie)

        return manager
    }

    private static createInBattleSquaddieManager(
        outOfBattleSquaddieManager: OutOfBattleSquaddieManager
    ): {
        inBattleSquaddieManager: InBattleSquaddieManager
        liniSquaddieId: BattleSquaddieId
        slitherDemonSquaddieId: BattleSquaddieId
    } {
        const manager = new InBattleSquaddieManager(
            InBattleSquaddieCollectionService.new(),
            outOfBattleSquaddieManager
        )

        const liniSquaddieId = manager.createNewSquaddie({
            outOfBattleSquaddieId:
                MissionEngineTestHarnessIds.lini.outOfBattleSquaddieId,
        })

        const slitherDemonSquaddieId = manager.createNewSquaddie({
            outOfBattleSquaddieId:
                MissionEngineTestHarnessIds.slitherDemon.outOfBattleSquaddieId,
        })

        return {
            inBattleSquaddieManager: manager,
            liniSquaddieId,
            slitherDemonSquaddieId,
        }
    }

    getLiniSquaddieId(): BattleSquaddieId {
        return this.liniSquaddieId
    }

    getSlitherDemonSquaddieId(): BattleSquaddieId {
        return this.slitherDemonSquaddieId
    }

    registerMovie(movie: Movie): void {
        if (!this.missionManager!.movieManager) {
            this.missionManager!.movieManager = new MovieManager()
        }
        this.missionManager!.movieManager.add(movie)
    }

    addObjective(objective: MissionObjective): void {
        this.missionManager!.missionState!.objectives.push(objective)
    }

    removeMissionEndingObjectives(): void {
        const missionState = this.missionManager!.missionState!
        missionState.objectives = missionState.objectives.filter(
            (objective) => !MissionObjectiveService.endsMission(objective)
        )
    }

    exhaustActionPoints(battleSquaddieId: BattleSquaddieId): void {
        const inBattleSquaddieManager =
            this.missionManager!.inBattleSquaddieManager!
        const { current } =
            inBattleSquaddieManager.getActionPoints(battleSquaddieId)
        inBattleSquaddieManager.spendActionPoints({
            battleSquaddieId,
            actionPoints: current,
        })
    }

    giveSlitherDemonToHumanController(): void {
        const missionState = this.missionManager!.missionState!
        const slitherDemonKey = SquaddieIdConverterService.squaddieIdToKey(
            this.slitherDemonSquaddieId
        )
        missionState.overrides = {
            ...missionState.overrides,
            controllerType: {
                ...missionState.overrides?.controllerType,
                squaddie: {
                    ...missionState.overrides?.controllerType?.squaddie,
                    [slitherDemonKey]: TurnControllerType.HUMAN,
                },
            },
        }
    }

    defeatSlitherDemon(): void {
        this.missionManager!.inBattleSquaddieManager!.dealDamageToSquaddie({
            battleSquaddieId: this.slitherDemonSquaddieId,
            damage: { amount: 999, type: undefined },
        })
    }

    placeSlitherDemonAdjacentToLini(): void {
        const coordinateMapManager =
            this.missionManager!.coordinateMapCollectionManager!
        coordinateMapManager.removeSquaddie({
            mapId: MissionEngineTestHarnessIds.mapId,
            battleSquaddieId: this.slitherDemonSquaddieId,
        })
        coordinateMapManager.addSquaddie({
            mapId: MissionEngineTestHarnessIds.mapId,
            battleSquaddieId: this.slitherDemonSquaddieId,
            coordinate: MissionEngineTestHarnessIds.lini.adjacentCoordinate,
        })
    }

    advanceToPlayerTurn(): void {
        this.transitionToNextPhase()
        this.transitionToNextPhase()
    }

    putActionOnCooldown(
        battleSquaddieId: BattleSquaddieId,
        squaddieAction: SquaddieAction
    ): void {
        if (squaddieAction.cooldownTurns == undefined) return
        this.missionManager!.inBattleSquaddieManager!.recordCooldown({
            battleSquaddieId,
            actionId: squaddieAction.id,
            turnsRemaining: squaddieAction.cooldownTurns,
        })
    }

    getActionCooldownRemainingForSquaddie(
        battleSquaddieId: BattleSquaddieId,
        actionId: string
    ): number | undefined {
        return this.missionManager!.inBattleSquaddieManager!.getActionCooldown({
            battleSquaddieId,
            actionId,
        })
    }

    recordActionUse(
        battleSquaddieId: BattleSquaddieId,
        actionId: string
    ): void {
        this.missionManager!.inBattleSquaddieManager!.recordActionUse({
            battleSquaddieId,
            actionId,
        })
    }

    getActionUsesThisTurnForSquaddie(
        battleSquaddieId: BattleSquaddieId,
        actionId: string
    ): number {
        return this.missionManager!.inBattleSquaddieManager!.getActionUsesThisTurn(
            {
                battleSquaddieId,
                actionId,
            }
        )
    }
}
