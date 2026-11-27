import { z } from "zod"

export type BattleSquaddieId = {
    inBattleSquaddieId: number
    outOfBattleSquaddieId: string
}

export const battleSquaddieIdSchema = z.object({
    inBattleSquaddieId: z.number(),
    outOfBattleSquaddieId: z.string().min(1),
}) satisfies z.ZodType<BattleSquaddieId>

export const BattleSquaddieIdService = {
    isSameSquaddie: (
        left: BattleSquaddieId,
        right: BattleSquaddieId
    ): boolean =>
        left.inBattleSquaddieId === right.inBattleSquaddieId &&
        left.outOfBattleSquaddieId === right.outOfBattleSquaddieId,
}
