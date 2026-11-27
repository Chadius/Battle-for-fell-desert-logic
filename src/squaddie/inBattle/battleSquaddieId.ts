export type BattleSquaddieId = {
    inBattleSquaddieId: number
    outOfBattleSquaddieId: string
}

export const BattleSquaddieIdService = {
    isSameSquaddie: (
        left: BattleSquaddieId,
        right: BattleSquaddieId
    ): boolean =>
        left.inBattleSquaddieId === right.inBattleSquaddieId &&
        left.outOfBattleSquaddieId === right.outOfBattleSquaddieId,
}
