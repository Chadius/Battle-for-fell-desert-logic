import { describe, expect, it } from "vitest"
import { SquaddieActionResultCalculator } from "../../calculate/result/squaddieActionResultCalculator.js"
import { RollGenerator } from "../../calculate/roll/rollGenerator.js"
import { InBattleSquaddieManager } from "../../../squaddie/inBattle/inBattleSquaddieManager.js"
import { InBattleSquaddieCollectionService } from "../../../squaddie/inBattle/inBattleSquaddieCollection.js"
import { OutOfBattleSquaddieService } from "../../../squaddie/outOfBattle/outOfBattleSquaddie.js"
import { SquaddieActionManager } from "../../squaddieActionManager.js"
import { SquaddieActionCollectionService } from "../../squaddieActionCollection.js"
import {
    HowToDetermineDegreeOfSuccess,
    SquaddieActionService,
    type THowToDetermineDegreeOfSuccess,
} from "../../squaddieAction.js"
import { ProficiencyType } from "../../../proficiency/proficiencyLevel.js"
import {
    DegreeOfSuccess,
    type TDegreeOfSuccess,
} from "../../../degreesOfSuccess/degreeOfSuccess.js"
import { SquaddieAffiliation } from "../../../affiliation/affiliation.js"
import {
    SquaddieConditionService,
    SquaddieConditionSource,
    SquaddieConditionType,
} from "../../../proficiency/squaddieCondition.js"
import { OutOfBattleSquaddieTestSetup } from "../../../testUtils/outOfBattleSquaddieTestSetup.js"
import { SquaddieIdConverterService } from "../../../squaddie/idConverterService.js"
import type { BattleSquaddieId } from "../../../squaddie/inBattle/battleSquaddieId.js"

const ACTION_ID = "action"
const DIE_FACES = [1, 2, 3, 4, 5, 6]

interface ForecastScenario {
    howToDetermineDegreeOfSuccess: THowToDetermineDegreeOfSuccess
    supportedDegrees: TDegreeOfSuccess[]
    defenderArmor: number
}

const supportedDegreeSets: TDegreeOfSuccess[][] = [
    [
        DegreeOfSuccess.CRITICAL,
        DegreeOfSuccess.SUCCESS,
        DegreeOfSuccess.FAILURE,
        DegreeOfSuccess.BOTCH,
    ],
    [DegreeOfSuccess.SUCCESS, DegreeOfSuccess.FAILURE],
    [DegreeOfSuccess.CRITICAL, DegreeOfSuccess.SUCCESS],
    [DegreeOfSuccess.SUCCESS, DegreeOfSuccess.BOTCH],
    [DegreeOfSuccess.SUCCESS],
]

const scenarios: ForecastScenario[] = [
    HowToDetermineDegreeOfSuccess.ACTOR_ROLLS_TO_HIT,
    HowToDetermineDegreeOfSuccess.TARGETS_ROLL_TO_RESIST,
].flatMap((howToDetermineDegreeOfSuccess) =>
    supportedDegreeSets.flatMap((supportedDegrees) =>
        [0, 4].map((defenderArmor) => ({
            howToDetermineDegreeOfSuccess,
            supportedDegrees,
            defenderArmor,
        }))
    )
)

describe("forecast chances match every possible roll", () => {
    it.each(scenarios)(
        "$howToDetermineDegreeOfSuccess supporting $supportedDegrees against $defenderArmor Armor",
        (scenario) => {
            const setup = createScenario(scenario)

            expect(forecastedChances(setup)).toEqual(rolledChances(setup))
        }
    )
})

interface ScenarioSetup {
    inBattleSquaddieManager: InBattleSquaddieManager
    squaddieActionManager: SquaddieActionManager
    attacker: BattleSquaddieId
    defender: BattleSquaddieId
}

const forecastedChances = (
    setup: ScenarioSetup
): Map<TDegreeOfSuccess, number> =>
    new Map(
        SquaddieActionResultCalculator.calculateForecastedResults({
            actor: setup.attacker,
            targets: [setup.defender],
            action: { id: ACTION_ID, manager: setup.squaddieActionManager },
            inBattleSquaddieManager: setup.inBattleSquaddieManager,
        })
            .filter((result) => result.chanceOutOf36 > 0)
            .map((result) => [result.degreeOfSuccess, result.chanceOutOf36])
    )

const rolledChances = (setup: ScenarioSetup): Map<TDegreeOfSuccess, number> => {
    const rolledDegreeCounts = new Map<TDegreeOfSuccess, number>()
    for (const firstDie of DIE_FACES) {
        for (const secondDie of DIE_FACES) {
            const degree = rolledDegree(setup, [firstDie, secondDie])
            rolledDegreeCounts.set(
                degree,
                (rolledDegreeCounts.get(degree) ?? 0) + 1
            )
        }
    }
    return rolledDegreeCounts
}

const rolledDegree = (
    setup: ScenarioSetup,
    dice: [number, number]
): TDegreeOfSuccess => {
    const { targetResults } =
        SquaddieActionResultCalculator.calculateActionResultsWithRolls({
            actor: setup.attacker,
            targets: [setup.defender],
            action: { id: ACTION_ID },
            managers: {
                inBattleSquaddieManager: setup.inBattleSquaddieManager,
                squaddieActionManager: setup.squaddieActionManager,
            },
            rollGenerator: new RollGenerator(dice),
        })
    return targetResults.get(
        SquaddieIdConverterService.squaddieIdToKey(setup.defender)
    )!.degreeOfSuccess
}

const createScenario = ({
    howToDetermineDegreeOfSuccess,
    supportedDegrees,
    defenderArmor,
}: ForecastScenario): ScenarioSetup => {
    const { manager: outOfBattleSquaddieManager, attributeSheet } =
        OutOfBattleSquaddieTestSetup.createManagerWithTestAttributeSheet()
    for (const [id, affiliation] of [
        ["attacker", SquaddieAffiliation.PLAYER],
        ["defender", SquaddieAffiliation.ENEMY],
    ] as const) {
        outOfBattleSquaddieManager.addOrUpdateSquaddie(
            OutOfBattleSquaddieService.new({
                id,
                affiliation,
                attributeSheetId: attributeSheet.id,
            })
        )
    }

    const inBattleSquaddieManager = new InBattleSquaddieManager(
        InBattleSquaddieCollectionService.new(),
        outOfBattleSquaddieManager
    )
    const attacker = inBattleSquaddieManager.createNewSquaddie({
        outOfBattleSquaddieId: "attacker",
    })
    const defender = inBattleSquaddieManager.createNewSquaddie({
        outOfBattleSquaddieId: "defender",
    })
    if (defenderArmor > 0) {
        inBattleSquaddieManager.addConditionsToSquaddie({
            battleSquaddieId: defender,
            conditions: [
                SquaddieConditionService.new({
                    type: SquaddieConditionType.ARMOR,
                    duration: undefined,
                    amount: { amount: defenderArmor },
                    source: SquaddieConditionSource.PHYSICAL,
                }),
            ],
        })
    }

    const squaddieActionManager = new SquaddieActionManager(
        SquaddieActionCollectionService.new()
    )
    squaddieActionManager.addOrUpdate(
        SquaddieActionService.new({
            id: ACTION_ID,
            proficiency: ProficiencyType.WEAPON_MARTIAL,
            howToDetermineDegreeOfSuccess,
            degreesOfSuccess: supportedDegrees,
            effectOnActor: { [DegreeOfSuccess.SUCCESS]: {} },
        })
    )

    return {
        inBattleSquaddieManager,
        squaddieActionManager,
        attacker,
        defender,
    }
}
