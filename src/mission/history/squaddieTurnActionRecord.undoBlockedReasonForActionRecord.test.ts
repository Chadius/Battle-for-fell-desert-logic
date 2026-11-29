import { describe, expect, it } from "vitest"
import {
    type SquaddieTurnActionRecord,
    SquaddieTurnActionRecordService,
    SquaddieTurnActionRecordUndoBlockedReason,
} from "./squaddieTurnActionRecord.js"
import {
    type SquaddieAction,
    SquaddieActionService,
} from "../../squaddieAction/squaddieAction.js"
import {
    SquaddieAffiliation,
    type TSquaddieAffiliation,
} from "../../affiliation/affiliation.js"
import { DegreeOfSuccess } from "../../degreesOfSuccess/degreeOfSuccess.js"
import { SquaddieIdConverterService } from "../../squaddie/idConverterService.js"
import type { BattleSquaddieId } from "../../squaddie/inBattle/battleSquaddieId.js"
import type { SquaddieActionResult } from "../../squaddieAction/calculate/result/squaddieActionResult.js"

describe("SquaddieTurnActionRecordService.calculateUndoBlockedReasonForActionRecord", () => {
    const actor: BattleSquaddieId = {
        inBattleSquaddieId: 1,
        outOfBattleSquaddieId: "actor",
    }
    const target: BattleSquaddieId = {
        inBattleSquaddieId: 2,
        outOfBattleSquaddieId: "target",
    }

    const actionThatCanOnlySucceed: SquaddieAction = SquaddieActionService.new({
        id: "can only succeed",
        degreesOfSuccess: [DegreeOfSuccess.CRITICAL, DegreeOfSuccess.SUCCESS],
        effectOnActor: { [DegreeOfSuccess.SUCCESS]: {} },
    })
    const actionThatCouldFail: SquaddieAction = SquaddieActionService.new({
        id: "could fail",
        degreesOfSuccess: [DegreeOfSuccess.SUCCESS, DegreeOfSuccess.FAILURE],
        effectOnActor: { [DegreeOfSuccess.SUCCESS]: {} },
    })

    const actorSpendsActionPoint: SquaddieActionResult = {
        battleSquaddieId: actor,
        actionPoints: { spent: 1 },
    }
    const targetIsHealed: SquaddieActionResult = {
        battleSquaddieId: target,
        healing: { net: 3, raw: 3 },
    }

    const recordOf = (
        squaddieAction: SquaddieAction,
        results: SquaddieActionResult[]
    ): SquaddieTurnActionRecord =>
        SquaddieTurnActionRecordService.new({
            action: squaddieAction,
            results,
        })

    const affiliations = ({
        actorAffiliation,
        targetAffiliation,
    }: {
        actorAffiliation: TSquaddieAffiliation
        targetAffiliation: TSquaddieAffiliation
    }): Map<string, TSquaddieAffiliation> =>
        new Map([
            [
                SquaddieIdConverterService.squaddieIdToKey(actor),
                actorAffiliation,
            ],
            [
                SquaddieIdConverterService.squaddieIdToKey(target),
                targetAffiliation,
            ],
        ])

    const undoBlockedReason = ({
        squaddieAction,
        results,
        actorAffiliation,
        targetAffiliation,
    }: {
        squaddieAction: SquaddieAction
        results: SquaddieActionResult[]
        actorAffiliation: TSquaddieAffiliation
        targetAffiliation: TSquaddieAffiliation
    }) =>
        SquaddieTurnActionRecordService.calculateUndoBlockedReasonForActionRecord(
            {
                squaddieTurnActionRecord: recordOf(squaddieAction, results),
                squaddieAffiliations: affiliations({
                    actorAffiliation,
                    targetAffiliation,
                }),
                squaddieAction,
            }
        )

    describe("when a player squaddie's action that can only succeed affects only the player squaddie", () => {
        it("does not block undo", () => {
            expect(
                undoBlockedReason({
                    squaddieAction: actionThatCanOnlySucceed,
                    results: [actorSpendsActionPoint],
                    actorAffiliation: SquaddieAffiliation.PLAYER,
                    targetAffiliation: SquaddieAffiliation.ALLY,
                })
            ).toBeNull()
        })
    })

    describe("when a player squaddie's action that can only succeed heals a friend", () => {
        it("does not block undo", () => {
            expect(
                undoBlockedReason({
                    squaddieAction: actionThatCanOnlySucceed,
                    results: [actorSpendsActionPoint, targetIsHealed],
                    actorAffiliation: SquaddieAffiliation.PLAYER,
                    targetAffiliation: SquaddieAffiliation.ALLY,
                })
            ).toBeNull()
        })
    })

    describe("when the recorded results include an enemy", () => {
        it("blocks undo because the action targeted enemies", () => {
            expect(
                undoBlockedReason({
                    squaddieAction: actionThatCanOnlySucceed,
                    results: [actorSpendsActionPoint, targetIsHealed],
                    actorAffiliation: SquaddieAffiliation.PLAYER,
                    targetAffiliation: SquaddieAffiliation.ENEMY,
                })
            ).toBe(
                SquaddieTurnActionRecordUndoBlockedReason.ACTION_TARGETED_ENEMIES
            )
        })
    })

    describe("when the recorded action could have failed", () => {
        it("blocks undo because of the action type", () => {
            expect(
                undoBlockedReason({
                    squaddieAction: actionThatCouldFail,
                    results: [actorSpendsActionPoint],
                    actorAffiliation: SquaddieAffiliation.PLAYER,
                    targetAffiliation: SquaddieAffiliation.ALLY,
                })
            ).toBe(
                SquaddieTurnActionRecordUndoBlockedReason.ACTION_TYPE_CANNOT_BE_UNDONE
            )
        })
    })

    describe("when the first recorded result belongs to a non-player squaddie, even one helping its own side", () => {
        it("blocks undo because the actor is not player affiliated", () => {
            expect(
                undoBlockedReason({
                    squaddieAction: actionThatCanOnlySucceed,
                    results: [actorSpendsActionPoint, targetIsHealed],
                    actorAffiliation: SquaddieAffiliation.ENEMY,
                    targetAffiliation: SquaddieAffiliation.ENEMY,
                })
            ).toBe(
                SquaddieTurnActionRecordUndoBlockedReason.ACTOR_IS_NOT_PLAYER_AFFILIATED
            )
        })
    })
})
