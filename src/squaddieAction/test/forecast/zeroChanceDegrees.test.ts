import { beforeEach, describe, expect, it } from "vitest"
import {
    type ForecastedActionResult,
    SquaddieActionResultCalculator,
} from "../../calculate/result/squaddieActionResultCalculator.js"
import { InBattleSquaddieManager } from "../../../squaddie/inBattle/inBattleSquaddieManager.js"
import { InBattleSquaddieCollectionService } from "../../../squaddie/inBattle/inBattleSquaddieCollection.js"
import { OutOfBattleSquaddieService } from "../../../squaddie/outOfBattle/outOfBattleSquaddie.js"
import { SquaddieActionManager } from "../../squaddieActionManager.js"
import { SquaddieActionCollectionService } from "../../squaddieActionCollection.js"
import { SquaddieActionService } from "../../squaddieAction.js"
import { ProficiencyType } from "../../../proficiency/proficiencyLevel.js"
import {
    DegreeOfSuccess,
    type TDegreeOfSuccess,
} from "../../../degreesOfSuccess/degreeOfSuccess.js"
import { SquaddieAffiliation } from "../../../affiliation/affiliation.js"
import {
    SquaddieConditionDecaysAt,
    SquaddieConditionService,
    SquaddieConditionSource,
    SquaddieConditionType,
} from "../../../proficiency/squaddieCondition.js"
import { OutOfBattleSquaddieTestSetup } from "../../../testUtils/outOfBattleSquaddieTestSetup.js"
import type { BattleSquaddieId } from "../../../squaddie/inBattle/battleSquaddieId.js"

const SWORD_ACTION_ID = "sword"
const DEFENDER_ARMOR_ALLOWING_A_CRIT_ONLY_ON_THE_FIRST_ATTACK = 1

describe("SquaddieActionResultCalculator.calculateForecastedResults - degrees with no chance", () => {
    let inBattleSquaddieManager: InBattleSquaddieManager
    let squaddieActionManager: SquaddieActionManager
    let attacker: BattleSquaddieId
    let defender: BattleSquaddieId

    beforeEach(() => {
        ;({ inBattleSquaddieManager, attacker, defender } =
            createAttackerAndDefenderWhoCanBeCritOnlyByTheFirstAttack())
        squaddieActionManager = createManagerWithSwordThatCanCritical()
    })

    const forecastSwordAttack = (): ForecastedActionResult[] =>
        SquaddieActionResultCalculator.calculateForecastedResults({
            actor: attacker,
            targets: [defender],
            action: { id: SWORD_ACTION_ID, manager: squaddieActionManager },
            inBattleSquaddieManager,
        })

    const chanceOf = (
        forecast: ForecastedActionResult[],
        degreeOfSuccess: TDegreeOfSuccess
    ): number | undefined =>
        forecast.find((result) => result.degreeOfSuccess === degreeOfSuccess)
            ?.chanceOutOf36

    describe("before the attacker has attacked this turn", () => {
        it("has a chance to critically hit", () => {
            expect(
                chanceOf(forecastSwordAttack(), DegreeOfSuccess.CRITICAL)
            ).toBeGreaterThan(0)
        })
    })

    describe("when attacking twice already leaves no chance to critically hit", () => {
        let forecast: ForecastedActionResult[]

        beforeEach(() => {
            inBattleSquaddieManager.incrementAttackContributionThisTurn({
                battleSquaddieId: attacker,
                amount: 2,
            })
            forecast = forecastSwordAttack()
        })

        it("still reports every degree the action supports", () => {
            expect(
                new Set(forecast.map((result) => result.degreeOfSuccess))
            ).toEqual(
                new Set([
                    DegreeOfSuccess.CRITICAL,
                    DegreeOfSuccess.SUCCESS,
                    DegreeOfSuccess.FAILURE,
                    DegreeOfSuccess.BOTCH,
                ])
            )
        })

        it("reports Critical at 0/36", () => {
            expect(chanceOf(forecast, DegreeOfSuccess.CRITICAL)).toBe(0)
        })
    })
})

const createAttackerAndDefenderWhoCanBeCritOnlyByTheFirstAttack = (): {
    inBattleSquaddieManager: InBattleSquaddieManager
    attacker: BattleSquaddieId
    defender: BattleSquaddieId
} => {
    const { manager: outOfBattleSquaddieManager, attributeSheet } =
        OutOfBattleSquaddieTestSetup.createManagerWithTestAttributeSheet()
    outOfBattleSquaddieManager.addOrUpdateSquaddie(
        OutOfBattleSquaddieService.new({
            id: "attacker",
            affiliation: SquaddieAffiliation.PLAYER,
            attributeSheetId: attributeSheet.id,
        })
    )
    outOfBattleSquaddieManager.addOrUpdateSquaddie(
        OutOfBattleSquaddieService.new({
            id: "defender",
            affiliation: SquaddieAffiliation.ENEMY,
            attributeSheetId: attributeSheet.id,
        })
    )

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
    inBattleSquaddieManager.addConditionsToSquaddie({
        battleSquaddieId: defender,
        conditions: [
            SquaddieConditionService.new({
                type: SquaddieConditionType.ARMOR,
                duration: {
                    duration: 10,
                    decaysAt: SquaddieConditionDecaysAt.TURN_END,
                },
                amount: {
                    amount: DEFENDER_ARMOR_ALLOWING_A_CRIT_ONLY_ON_THE_FIRST_ATTACK,
                },
                source: SquaddieConditionSource.PHYSICAL,
            }),
        ],
    })

    return { inBattleSquaddieManager, attacker, defender }
}

const createManagerWithSwordThatCanCritical = (): SquaddieActionManager => {
    const squaddieActionManager = new SquaddieActionManager(
        SquaddieActionCollectionService.new()
    )
    squaddieActionManager.addOrUpdate(
        SquaddieActionService.new({
            id: SWORD_ACTION_ID,
            proficiency: ProficiencyType.WEAPON_MARTIAL,
            degreesOfSuccess: [
                DegreeOfSuccess.CRITICAL,
                DegreeOfSuccess.SUCCESS,
                DegreeOfSuccess.FAILURE,
                DegreeOfSuccess.BOTCH,
            ],
            effectOnActor: {
                [DegreeOfSuccess.SUCCESS]: {},
            },
        })
    )
    return squaddieActionManager
}
