import { describe, expect, it } from "vitest"
import {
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
import {
    DegreeOfSuccess,
    type TDegreeOfSuccess,
} from "../../degreesOfSuccess/degreeOfSuccess.js"
import { SquaddieIdConverterService } from "../../squaddie/idConverterService.js"
import type { BattleSquaddieId } from "../../squaddie/inBattle/battleSquaddieId.js"

describe("SquaddieTurnActionRecordService.calculateUndoBlockedReasonForAction", () => {
    const actor: BattleSquaddieId = {
        inBattleSquaddieId: 0,
        outOfBattleSquaddieId: "actor",
    }
    const ally: BattleSquaddieId = {
        inBattleSquaddieId: 1,
        outOfBattleSquaddieId: "ally",
    }
    const enemy: BattleSquaddieId = {
        inBattleSquaddieId: 2,
        outOfBattleSquaddieId: "enemy",
    }

    const affiliationsWith = (
        actorAffiliation: TSquaddieAffiliation
    ): Map<string, TSquaddieAffiliation> =>
        new Map([
            [
                SquaddieIdConverterService.squaddieIdToKey(actor),
                actorAffiliation,
            ],
            [
                SquaddieIdConverterService.squaddieIdToKey(ally),
                SquaddieAffiliation.ALLY,
            ],
            [
                SquaddieIdConverterService.squaddieIdToKey(enemy),
                SquaddieAffiliation.ENEMY,
            ],
        ])

    const actionWithDegrees = (
        degreesOfSuccess: TDegreeOfSuccess[]
    ): SquaddieAction =>
        SquaddieActionService.new({
            id: "action",
            degreesOfSuccess,
            effectOnActor: { [DegreeOfSuccess.SUCCESS]: {} },
        })

    const alwaysSucceeds = actionWithDegrees([
        DegreeOfSuccess.CRITICAL,
        DegreeOfSuccess.SUCCESS,
    ])

    it("allows an action that can only succeed, by a player, on friends", () => {
        expect(
            SquaddieTurnActionRecordService.calculateUndoBlockedReasonForAction(
                {
                    actor,
                    targets: [actor, ally],
                    squaddieAffiliations: affiliationsWith(
                        SquaddieAffiliation.PLAYER
                    ),
                    squaddieAction: alwaysSucceeds,
                }
            )
        ).toBeNull()
    })

    it("blocks an action that could fail", () => {
        expect(
            SquaddieTurnActionRecordService.calculateUndoBlockedReasonForAction(
                {
                    actor,
                    targets: [ally],
                    squaddieAffiliations: affiliationsWith(
                        SquaddieAffiliation.PLAYER
                    ),
                    squaddieAction: actionWithDegrees([
                        DegreeOfSuccess.SUCCESS,
                        DegreeOfSuccess.FAILURE,
                    ]),
                }
            )
        ).toBe(
            SquaddieTurnActionRecordUndoBlockedReason.ACTION_TYPE_CANNOT_BE_UNDONE
        )
    })

    it("blocks an action by a squaddie who is not player affiliated", () => {
        expect(
            SquaddieTurnActionRecordService.calculateUndoBlockedReasonForAction(
                {
                    actor,
                    targets: [actor],
                    squaddieAffiliations: affiliationsWith(
                        SquaddieAffiliation.ALLY
                    ),
                    squaddieAction: alwaysSucceeds,
                }
            )
        ).toBe(
            SquaddieTurnActionRecordUndoBlockedReason.ACTOR_IS_NOT_PLAYER_AFFILIATED
        )
    })

    it("blocks an action that targets an enemy", () => {
        expect(
            SquaddieTurnActionRecordService.calculateUndoBlockedReasonForAction(
                {
                    actor,
                    targets: [ally, enemy],
                    squaddieAffiliations: affiliationsWith(
                        SquaddieAffiliation.PLAYER
                    ),
                    squaddieAction: alwaysSucceeds,
                }
            )
        ).toBe(
            SquaddieTurnActionRecordUndoBlockedReason.ACTION_TARGETED_ENEMIES
        )
    })
})
