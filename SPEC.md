# The Battle of Fell Desert — Game Specification

This document describes the technical requirements, current capabilities, known gaps, and phased
implementation plan for the game logic layer. It is intended to be read alongside `CLAUDE.md`
(code-style conventions) and to serve as the primary reference when implementing new features.

To auto-load this file into Claude's context, add `@SPEC.md` to `CLAUDE.md`.

---

## Game Concept

The Battle of Fell Desert is a turn-based tactical strategy game. Players control a squad of
squaddies on a grid map, taking turns against enemy and ally squads. The logic layer is
engine-agnostic: it produces and consumes pure data so any rendering engine can display the state.

A **mission** is a self-contained battle with a map, squaddies, objectives, and turn structure.
The mission ends when all objectives are resolved or a failure condition is met.

---

## Architecture Overview

The system follows a layered pattern:

```
Engine Layer       MissionEngine — receives player input, queues results, checks end state
Manager Layer      MissionManager, InBattleSquaddieManager, SquaddieActionManager, etc.
Collection Layer   InBattleSquaddieCollection, SquaddieActionCollection, CoordinateMapCollection, etc.
Data Layer         InBattleSquaddie, SquaddieAction, CoordinateMap, Squad, SquaddieItem, etc.
```

Key principle: **Data Objects are immutable**. Mutations produce a new clone. Managers hold state;
Collections are the equivalent of in-memory tables; Data Objects are pure value types.

### Domain Folders Under `src/`

| Folder                  | Purpose                                                         |
| ----------------------- | --------------------------------------------------------------- |
| `squaddie/inBattle/`    | In-mission character state (HP, action points, conditions)      |
| `squaddie/outOfBattle/` | Static character definition (attributes, action list)           |
| `squaddieAction/`       | Action definitions, targeting, calculation, application         |
| `squad/`                | Squad groupings and roles                                       |
| `squaddieItem/`         | Equipment and passive bonuses                                   |
| `affiliation/`          | Team constants (PLAYER, ALLY, ENEMY, NONE) and friendship rules |
| `proficiency/`          | Attribute scores, proficiency levels, condition types           |
| `coordinateMap/`        | Grid map, terrain, pathfinding adapter                          |
| `aStarSearch/`          | Generic A\* implementation                                      |
| `priorityQueue/`        | Min-heap used by A\*                                            |
| `degreesOfSuccess/`     | Hit probability (CRITICAL / SUCCESS / FAILURE / BOTCH)          |
| `mission/`              | MissionEngine, MissionManager, turn state, objectives, history  |

---

## Implemented Systems

### Characters (Squaddies)

- **Out-of-battle definition**: static attributes (BODY/MIND/SOUL scores), max HP, movement
  properties, proficiency levels (UNTRAINED → LEGENDARY), action list, affiliation, items held.
- **In-battle state**: current HP, remaining action points (default 3 per turn), active conditions,
  items used in this mission.
- Lookup by both in-battle ID and out-of-battle ID via `IdConverterService`.

### Actions and Combat

- Action definitions carry: attribute used, targeting profile, proficiency type, and four outcome
  tables (CRITICAL / SUCCESS / FAILURE / BOTCH), each specifying effects on actor and target.
- **Effects** include: spend/restore action points, deal damage, heal, apply/dispel/treat conditions,
  move to a destination.
- **Hit calculation**: actor rolls 2d6, adds proficiency bonus and attribute modifier, subtracts
  target defense; result maps to a degree of success. `DegreeOfSuccessService.getDegreeForRoll`
  is the one rule: a value of 6 or more is a Critical, 0 to 5 a Success, -1 to -5 a Failure, and
  -6 or less a Botch; double sixes raise the degree one step and double ones lower it.
- An action lists the degrees it can reach in `degreesOfSuccess`, which must include `SUCCESS`.
  An `AUTOMATIC_SUCCESS` action lists only `SUCCESS`. `SquaddieActionService.new` throws and the
  action schema rejects either mistake. A rolled degree the action does not list becomes the nearest
  one it does (`DegreeOfSuccessService.getNearestSupportedDegree`): a Critical becomes a Success, a
  Botch becomes a Failure (or a Success if the action cannot fail), and a Failure becomes a Success.
- `SquaddieActionForecastCalculator` computes probability distributions (out of 36) for each
  outcome before committing, by running all 36 rolls through the same two rules as the dice, so a
  forecast always matches what the dice can produce. A forecast (`calculateForecastedResults`, surfaced by
  `MissionEngine.previewReadiedActionAndForecastResults`) lists every degree in the action's
  `degreesOfSuccess`, even at 0/36 — an attack too penalized to critically hit still reports
  Critical at 0 — and never a degree the action does not support (a Shield Raise listing only
  `SUCCESS` reports only Success).
  Each forecast's `modifierBreakdown` carries `isFlankingTarget` (the actor flanks the target) and
  `isTargetOffGuardByFlanking` (the flank actually lowered the target's Armor by 1: the action is
  defended by Armor and the target is not already OFF_GUARD), so a host shows an Off-Guard badge
  only when it applies.
- `SquaddieActionResultCalculator` commits an action given actual dice rolls.
- `ApplyResultService` writes calculated results back into in-battle state.
- Undo support: `SquaddieActionResultCalculator.reverseResult` reverses the last undoable action —
  action points, damage, healing, conditions, movement, cooldowns (cleared), uses this turn and
  this mission (refunded), and multiple attack penalty contribution (refunded). Each history record
  also stores the `missionStatisticsChange` it caused, which undo subtracts from the mission totals.
  One action use is one history record holding every target's results, so one undo reverses the
  whole action, and it is blocked if any target was a foe.

### Movement and Pathfinding

- Grid-based 2D map with per-cell movement cost and walkability.
- A\* pathfinding via `AStarSearchService` + `CoordinateMapAStarAdapter`.
- Multiple movement types: WALK, JUMP, PHASE.
- Path is expressed as ordered `CoordinateMovePathStep` records.
- Squaddies block movement by default; the adapter supports `stopSearchOnSquaddie` flag.
- An `ACTOR_CHOSEN` move must set `actionPoints.additional.movementPathActionPointCost: true`, so
  pathfinding always checks its destination (`SquaddieActionService.new` throws and the action
  schema rejects it otherwise). A move with a set price, such as a Charge that costs 2 AP and
  covers 2 AP worth of movement, or a fixed-range jump, is `ACTOR_CHOSEN_SPECIAL_TRAVERSAL` with
  `squaddieMovementSpecialTraversalInfo.actionPointsOfMovement`.
  A destination holding another squaddie is therefore rejected as `DESTINATION_BLOCKED`.
- `ReachablePreviewCalculator` (`src/squaddieAction/calculate/reachablePreview/`) is the single home
  for "what can this squaddie reach" previews, wrapping `SquaddieActionValidationService`.
  `MissionEngine`/`MissionManager` expose thin delegators over it; every one takes an optional
  `{ actionPoints: "current" | "maximum" }`.
- `getMovementOptionsWithCosts(actor, options?)` returns reachable movement destinations with AP costs.
- `getActionableCoordinates(actor, options?)` returns the coordinates the squaddie could target with
  an ability **from its current position** — each entry carries the action id, target coordinate, the
  squaddies standing there, and the AP cost. A squaddie that cannot move but has a melee attack still
  reports its adjacent tiles here.
- `getTargetDestinationsForAction(actor, actionId, options?)` returns the destinations a
  movement-granting action (special traversal such as Leap, or teleporting a target such as Rescue)
  could send the actor or its target. These are the actions for which
  `SquaddieActionService.getRequiredDecisions(action)` reports `requiresTargetDestination`.
- `getReachableActionTargets(actor, options?)` returns the squaddie's **threat range**: every
  coordinate it could target with an ability this turn after first moving into position, each with
  the minimum move+act AP cost. Lets a caller show an enemy's reach so a player can stay out of it or
  bait the enemy into moving. Runs one action-validity pass per reachable standing position — a
  select-time query, not a per-frame one — and does not model act-then-move-then-act.
- For every query, `actionPoints` is `"current"` (default — remaining AP this turn) or `"maximum"`
  (the squaddie's maximum AP, already reduced by SLOWED, ignoring whose turn it is) — the latter
  previews what an off-turn enemy/ally could do on its next turn. Terrain cost, walls/pits, blocking
  squaddies, and movement conditions (ELUSIVE, HUSTLE) are honored in every mode.

### Targeting

- Range modes: MELEE (adjacent) and RANGED.
- Area shapes: BLOOM (expanding circle), LINE, CONE (constants defined; area expansion is per action).
- Affiliation filters: target self, friends, or foes; determined by `SquaddieAffiliationService`.
- `SquaddieActionValidationService` confirms a proposed target is legal before acting.
- `SquaddieActionService.getTargetScope(action)` classifies an action as `SELF`, `SINGLE`, or `AREA`
  (`areaOfEffectSize > 0`, or any LINE/CONE). Combined with `isAttackAction` and `targeting.range`,
  consumers can tell e.g. a single-target melee attack apart without inspecting targeting internals.
  `isAttackAction` is true when the action targets foes and deals damage, drains their action
  points, or applies a hindering condition.
  `SquaddieActionService.coversArea(action)` is the single rule for "is this an area action" —
  validation, aim-coordinate previews, and `getRequiredDecisions` all use it, so a width-0 LINE
  (e.g. Lightning Bolt) is validated and resolved as a line through the aimed point, not a single
  target. Area actions must be readied with `decisions.targetCoordinate`, except `SELF`-range ones,
  which default to the actor's own tile.
- `MissionEngine.getAimCoordinatesForAction` lists the hexes a player may aim at, built with the same
  rules as validation: when `aimCoordinateRequiresTarget` is true (the default), an area action only
  offers hexes holding one of its targets. Each `AimCoordinateResult` carries
  `affectedCoordinates` — the tiles the action covers from that aim hex after walls/pits block line
  of sight (`AoeTargetResolutionService.resolveAoeCoverage`), for highlighting. It includes the
  actor's own tile when the shape covers it; single-target actions report just the aim hex.
- `SquaddieActionClassificationService.classify(action)` derives one classification from the
  action's data, checked in order: `END` (only spends `"all"` AP), `MOVE` (only moves the actor,
  e.g. Move and Leap; moving and gaining ARMOR is a `SELF` `ASSIST`, since the actor can stay
  put), `CARRY` (moving targets is its only effect on them, whether or not the actor also moves,
  e.g. Rescue or a pull), then `PROFICIENCY_REACH_OUTCOME` (72 values, e.g. `MIND_LINE_DAMAGE`),
  else `UNKNOWN`.
    - Proficiency: `WEAPON` for any weapon proficiency, `BODY`/`MIND`/`SOUL` for that attribute's
      skill or defense proficiency; `ARMOR`/`UNKNOWN` proficiency falls back to the action's
      `attribute`.
    - Reach: `LINE`/`CONE`/`BLOOM` when `coversArea` (so `BLOOM` means size > 0, and a width-0
      LINE is still `LINE`); `SELF` when `getTargetScope` is `SELF`; `MELEE` at `MELEE` or `REACH`
      range; otherwise `RANGED`.
    - Outcome, first match wins: `DAMAGE` (damages a foe; a Charge or damaging shove counts),
      `HINDER` (drains a foe's AP or applies a hindering condition), `ASSIST` (heals, restores AP,
      treats/dispels, or applies a helpful condition to the actor, self or a friend). An action that
      only harms friends or only helps foes is `UNKNOWN`.
- `SquaddieActionClassificationService.parts(classification)` returns a composed
  (`PROFICIENCY_REACH_OUTCOME`) classification's `{ proficiency, reach, outcome }` (`undefined`
  for `END`/`MOVE`/`CARRY`/`UNKNOWN`), so consumers group by an axis without parsing the string.
  `all()` lists every classification (76 values).
- Classification has no override. Every entry in `MissionEngine.getSquaddieActionValidity`'s valid
  and invalid lists carries its `classification`.
- Icons are the host's responsibility: it maps each classification (or a specific action ID) to
  art; this layer never names art. A `REACH` action is classified as melee whether it is a polearm
  or a slingshot, so the host picks a different icon by action ID to tell them apart.
- Every entry in `getSquaddieActionValidity`'s valid and invalid lists also carries
  `actionPointCostDependsOnMovementPath` (`SquaddieActionService.actionPointCostDependsOnMovementPath`):
  true when the action charges AP for the path moved (e.g. the default Move), so its `apCost` alone
  is not the full cost.
- A `ReadiedAction` that has been used becomes a `ResolvedAction`: one action use, with its
  `actionId`, `actorSquaddieKey`, `actorRoll` and one `TargetResult` per squaddie in `targetResults`.
  Each `TargetResult` has the degree of success and, in `squaddieChanges`, a list of
  `SquaddieChange`s. A `SquaddieChange` is what happened to one squaddie: damage, healing, movement,
  conditions, action points. Forecasts, mission history and phase transitions use `SquaddieChange`
  too, and a phase transition's changes come from no action. `SerializedResolvedAction` and
  `SerializedSquaddieChange` are their JSON forms.
- Every `ResolvedAction` carries the `actionId` that produced it and the `actorSquaddieKey` that
  used it, so consumers can look up these facts (via `MissionEngine.getActionById`) after the
  readied action has been cleared.
- Each `SquaddieChange` names the squaddie it affects with one `battleSquaddieId`. Saved
  mission history uses the same shape; a save whose results carry separate `inBattleSquaddieId`
  and `outOfBattleSquaddieId` fields fails to load. Likewise, a saved coordinate map names each tile's
  squaddie with `battleSquaddieId`; a save whose tiles carry the old `squaddieId` field fails to load.

### Turn Structure

Phases cycle in order:

```
TURN_START
  PLAYER_TURN_START → PLAYER_TURN → PLAYER_TURN_END
  ALLY_TURN_START   → ALLY_TURN   → ALLY_TURN_END
  ENEMY_TURN_START  → ENEMY_TURN  → ENEMY_TURN_END
  NONE_AFFILIATION_TURN_START → NONE_AFFILIATION_TURN → NONE_AFFILIATION_TURN_END
TURN_END
```

`MissionTurnService` advances phases, resets action points for the newly-active affiliation, and
skips phases for affiliations that have no living squaddies.

Once a squaddie acts in a phase, the other squaddies of that affiliation cannot ready actions until
it ends its turn or runs out of action points (undo can release it). `MissionEngine.getSquaddieMidTurn()`
returns that squaddie, or `undefined`, so a host can explain the lock before the player tries to act;
`readyAction` uses the same rule when it refuses. `endSquaddieTurn` goes through `readyAction`, so it
follows the same rules and throws when one refuses.

#### Ending the Mission

Logic decides the outcome; the host decides when the mission is over, because the player has to see
the ending first. An objective with a `MISSION_ENDS` or `MISSION_FAILURE` reward is therefore never
marked as rewarded by the engine, even when it also has a reward the engine triggers, such as
`PLAY_MOVIE`. While one is completed but not rewarded:

- Its other rewards trigger once. `MissionObjective.hasTriggeredRewards` records that and is saved,
  so an ending movie does not replay.
- Phases stop advancing on their own, no AI action is readied, and `readyAction` refuses with
  `MISSION_ENDING`. Movies still play and take commands.
- `isDone()` is false.

The host finds these objectives with `getCompletedTerminalButNotRewardedObjectives()`, waits for any
movie to finish, shows its victory or defeat screen, then calls `markMissionObjectiveAsRewarded(id)`.
Only then is `isDone()` true. `transitionToNextPhase()` is an explicit host command and is not
stopped, so a host must not call it while the mission is ending.

#### Rejections

Logic never words a refusal; it returns a code and the host writes the text. `readyAction` returns
`ReadyActionResult`: `{ isValid: true }` or `{ isValid: false, rejection }`. A `ReadyActionRejection`
is either one of `ReadyActionRejectionReason` (movie playing, mission ending, deployment in progress, not this
squaddie's turn, AI controlled, another squaddie has a readied action, another squaddie is mid-turn)
or a `SquaddieActionRejection` from validation. `SquaddieActionValidationService.isActionValid`
returns that `rejection`, and every entry in `getSquaddieActionValidity`'s invalid list carries one.

Each rejection is `{ reason }` plus only the fields its code needs, as a discriminated union:

| Code                                  | Extra fields                                  |
| ------------------------------------- | --------------------------------------------- |
| `ON_COOLDOWN`                         | `turnsRemaining`                              |
| `USES_PER_TURN_EXHAUSTED`             | `usesThisTurn`, `usesPerTurn`                 |
| `USES_PER_MISSION_EXHAUSTED`          | `usesThisMission`, `usesPerMission`           |
| `NOT_ENOUGH_ACTION_POINTS`            | `actionPointsNeeded`, `actionPointsRemaining` |
| `ANOTHER_SQUADDIE_HAS_READIED_ACTION` | `squaddieWithReadiedAction`                   |
| `ANOTHER_SQUADDIE_IS_MID_TURN`        | `squaddieMidTurn`                             |

A code that needs a number gets a new field rather than a sentence. Undo refusals follow the same
idea: `canUndoLastPlayerUndoableAction` and `undoLastPlayerUndoableAction` return a
`SquaddieTurnActionRecordUndoBlockedReason` code as `reason`.

`MissionEngine.finalizeLoadingMission()` returns `{ isValid: true }` or one of two failures.
`{ isValid: false, missionFileErrors }` lists problems with the mission files, written for the
author. `{ isValid: false, rejection: { reason } }` means the files are fine but the campaign stops
the mission from starting: `NO_PLAYER_SQUADDIE_CAN_DEPLOY` means every campaign squaddie is injured
and the mission has no player squaddies of its own. `CAMPAIGN_SQUADDIE_ATTRIBUTE_SHEET_NOT_FOUND`
carries `attributeSheetsNotFound`, one `{ campaignSquaddieId, outOfBattleSquaddieId, attributeSheetId }`
per uninjured campaign squaddie whose attribute sheet is not loaded. A campaign squaddie whose
`outOfBattleSquaddieId` is loaded uses that squaddie's attribute sheet, and the entry names that
squaddie in `outOfBattleSquaddieId`; otherwise it uses its own `outOfBattleAttributeSheetId`, and
`outOfBattleSquaddieId` is `undefined`. So a host can tell which file names the missing sheet: the
out-of-battle squaddie's, or the army entry's.

`deployCampaignSquaddie`, `undeployCampaignSquaddie` and `swapCampaignSquaddieDeployment` return a
`CampaignSquaddieDeploymentResult`: `{ isValid: true }` or `{ isValid: false, rejection }`, where
`UNKNOWN_COORDINATE_ID` carries the `coordinateId` the mission does not have and
`UNKNOWN_CAMPAIGN_SQUADDIE_ID` carries the `campaignSquaddieId` the army does not have. Other
deployment mistakes, such as deploying an injured squaddie, still throw.

The undo methods return the same kind of union as `finalizeLoadingMission`:
`LastActionUndoAvailability` (`canUndo` with the `actionToUndo` record, or a `reason`) and
`UndoResult` (the `removedAction` or a `reason`). `actionToUndo` is the same record undo would
return as `removedAction`, so a host can label the undo button with the action and its `actor`.

`MissionEngine.forecastUndoAvailabilityForReadiedAction()` answers, before the roll, whether the
player could undo the readied action, as an `UndoAvailability` (no record, since the action has
not happened yet). The answer never depends on the
roll: an action that could do anything but Success or Critical is `ACTION_TYPE_CANNOT_BE_UNDONE`,
and a Critical can be undone like a Success. It applies the same before-roll rules as undo
(`SquaddieTurnActionRecordService.calculateUndoBlockedReasonForAction`), plus
`NO_HUMAN_SQUADDIE_CAN_ACT_AFTERWARD`: if the action could leave the actor with no AP while no
other human-controlled squaddie can act, control passes on and the record is no longer last. Undo
only reverses the most recent action, so "can undo" means "until you act again".

`MissionEngine.hasSquaddieActedThisTurn(squaddieId)` reports whether that one squaddie has acted this
turn (including a 0-AP action or `endSquaddieTurn`); undoing their only action makes it false again.
"Turn" is the whole round, so it stays true through later phases until `turnCount` advances.

During the PLAYER_TURN_START phase, the engine restores action points for all Player Affiliated squaddies.
If there are no Player Affiliated squaddies, the Player-based phases are skipped entirely.

Squaddie Conditions give effects either immediately or at the start of the phase, but the duration ticks down at the end
of the phase. For example, a bleed effect for a Player squaddie would reduce hit points during PLAYER_TURN_START, but
the duration would tick down during PLAYER_TURN_END.

### Squads and Affiliation

- Squaddies belong to a `Squad` with a named role; squads carry an `affiliation`.
- `SquaddieAffiliationService.areFriends()`: PLAYER and ALLY are mutual friends; ENEMY is only
  friendly with ENEMY; NONE has no allies.
- In general, the user will be able to control PLAYER squaddies. There may be situations where a PLAYER squaddie is
  paralyzed and unable to act, or they are enticed to move towards enemies. These squaddies will always move after the
  player controls all controllable PLAYER squaddies. To test the AI, we may allow the AI to control Player squaddies. We
  may also have decoy units that move with AI.
- In general, ENEMY, ALLY, and NONE squaddies are controlled by the game logic. For testing purposes, we may allow the
  Player to control these squaddies.

### Mission State

- `MissionState` holds the map ID, objectives list, and current turn.
- `MissionObjective` has completion criteria and rewards (MISSION_ENDS, MISSION_FAILURE,
  BONUS_EXPERIENCE, GAIN_ITEM).
- `MissionHistory` records every action taken by every squaddie each turn, enabling replay and undo.
- `InMissionSummary` is a snapshot (squaddies, map, turn, objectives) suitable for rendering.
- `MissionEngine.getMissionStatistics()` returns the current PLAYER-team totals (all zero before
  any action). `MissionEngine.getSquaddieInfo(id).attackContributionThisTurn` reports how much the
  squaddie has added toward its multiple attack penalty this turn.
- `MissionEngine.getSquaddieInfo(id).absorbAmount` is the damage the squaddie's ABSORB conditions will
  soak before it loses HP (its temporary hit points), using the same per-source stacking as damage,
  so a host does not recompute it from `conditions`.
- `MissionEngine.getSquaddieInfo(id).conditionTotals` lists one `SquaddieConditionTotal` per active
  condition type, hindering types first: `totalAmount` (the effective amount after stacking, or
  `undefined` for a binary condition), `isHindering` (a negative ARMOR total is hindering), and
  `stackedConditions`, each with its `source`, `amount`, `turnsRemaining` (`undefined` when
  unlimited) and `contributesToTotal`. A host shows the total as the badge and the stacked
  conditions as the detail, without copying the stacking rule. A type whose conditions cancel to 0
  is left out.
- `MissionEngine.getMissionObjectiveStatuses()` reports every objective, hidden ones included and
  marked `hidden`, with `isCompleted`, `hasGivenReward`, its `rewardTypes` (so a host can tell goals
  like `MISSION_ENDS` from cutscene triggers like `PLAY_MOVIE`), and one status per criterion:
  `isSatisfied` plus an optional `progress` (`MissionObjectiveProgressService`). Progress is codes,
  IDs and numbers only; hosts own the wording.
    - `ALL_SQUADDIES_DEFEATED`: each selected squaddie with `isDefeated`, plus `defeatedCount` and
      `remainingCount`.
    - `SPECIFIC_SQUADDIES_DEFEATED` / `SPECIFIC_SQUADDIES_INJURED`: each selected squaddie with
      `isDefeated` (these criteria fire on a single action, so current status is the progress).
    - `PHASE_REACHED`: the target `turnCount`/`missionAffiliationTurn` and `turnsRemaining`.
    - `ARMY_LEADER_DEFEATED`: the leader's squaddie with `isDefeated`; no progress when there is no
      army or the leader is not on the map.

### Items

Squaddies can carry a small inventory, ranging from 1 to 5 items. Some items provide a passive bonus, like equipment.
Other items are consumable, like healing potions.

The items are refilled between missions. So by equipping a healing potion, the squaddie can use the healing ability
once per mission.

- `SquaddieItem` provides passive proficiency bonuses and grants additional action IDs.
- `SquaddieItemManager` handles CRUD; items are attached to attribute sheets.

### Resources

Logic holds only opaque resource keys, such as `resourceManifestEntryId`. It holds no display
names either: maps, squads, campaign missions and campaign squaddies are known only by `id`, and
their names live in the presentation package's content files. The content and media
manifests, and resolving a key to its description or file, live in the presentation package
(`fell-desert-presentation-layer`).

### Loading Data Errors

The `add…FromJson` methods (squaddies, attribute sheets, items, maps, actions, and the army's
campaign squaddies) never throw on bad data, and neither does `deserializeAll` on the campaign
squaddie deployment coordinate collection. They load every valid entry and return a `DataLoadError` (`src/dataLoad/`) for each problem,
so a host or the data editor can find the file and field without reading logic's wording:

- `SECTION_IS_NOT_AN_ENTRY_OR_LIST`: the whole section is not an entry, a list of entries, or
  `{ createdAt, data }` wrapping either. Carries `dataObjectType` and a `receivedJsonType` code.
- `ENTRY_IS_INVALID`: one entry failed its schema. Carries `dataObjectType`, `entryIndex`,
  `entryId` (when the entry has a non-empty string `id`) and `issues`, each a `{ path, message }` pointing
  at the field.

Each data service offers `safeDeserialize`, which returns those issues instead of throwing;
`deserialize` still throws, for data logic wrote itself.

`MissionEngine.loadMissionFromJson` never throws on bad data either, and loads all or nothing. It
returns a `MissionLoadResult`:

- `{ isValid: true, warnings }`.
- `{ isValid: false, loadErrors }`: every entry that failed to load, mission state included
  (`dataObjectType` `MISSION_STATE`). Each `MissionLoadError` is a `DataLoadError` plus a
  `dataSource`, `MISSION` or `CAMPAIGN` (from `campaignData`). Nothing is kept and the mission is
  not validated, so one bad file doesn't flood the list with follow-on errors.
- `{ isValid: false, validationErrors, warnings }`: everything loaded, but the mission does not
  hold together, such as a mission state naming a map that was not loaded.

`warnings` lists each entry defined in both the campaign and the mission data, as a
`MissionOverridesCampaignEntryWarning`: `reason` `MISSION_OVERRIDES_CAMPAIGN_ENTRY` (from
`MissionLoadWarningReason`), `dataObjectType` and `entryId`. The mission's copy wins.

`MissionEngine.reloadMissionStateFromJson` replaces the mission state of a mission that is already
loaded. It never throws on bad data, and keeps the existing mission state unless the new one loads
and validates. It returns a `MissionStateLoadResult`: `{ isValid: true }`,
`{ isValid: false, loadErrors }` (`DataLoadError`s with `dataObjectType` `MISSION_STATE`), or
`{ isValid: false, validationErrors }`.

The types live in `src/mission/missionJsonLoad.ts`.

`MissionEngine.safeDeserialize` loads a save. It never throws on bad data and loads all or
nothing. It returns a `MissionEngineSafeDeserializeResult`: `{ isValid: true, missionEngine }` or
`{ isValid: false, loadErrors }`, listing every part of the save that failed: the save itself
(`dataObjectType` `MISSION_ENGINE`), the mission state, the in-battle squaddies
(`IN_BATTLE_SQUADDIE_COLLECTION`), and each map and action entry. The save's readied action and
action results are not checked.

### Movies

Movies are split into state and content. Logic owns scene order, the decision the player picked,
image scene transitions and scrolling, `PLAY_MOVIE` rewards, and making `readyAction` wait while a
movie plays. Text, captions, images, portraits, layout and speakers live in `movieContent.json` in
the presentation package, keyed by the ids below. `MovieLoader` ignores those fields in a movie
file that still carries them.

- Every `DIALOG` and `DECISION` line has an `id` the author writes. `MovieLoader` rejects a line
  with no id, an empty id, or an id repeated within its scene; two scenes may share one. Content is
  looked up by id so that editing a script can't point at the wrong text.
- `MissionEngine.getMovieStatus()` reports `movieId`, the current scene's `sceneId` and, for a
  conversation, its `lineId` and, on a `DECISION` line, each option's `decisionId`. A
  `DecisionRecord` stores `lineId`, not the line's position.
- `MissionEngine.getTextSubstitutionTokens()` returns the turn count and mission statistics as raw
  numbers, because `plural()`, `ordinal()` and `round()` need numbers and formatting one for a
  locale belongs to the host. `TIME_ELAPSED` is not a logic token: the host supplies it, through
  the presentation package's `HostTextSubstitutionToken`.
- `MissionEngine.selectMovieDecision` returns a `MovieDecisionResult`: `{ isValid: true }` or
  `{ isValid: false, rejection: { reason } }`, where `reason` is a `MovieDecisionRejectionReason`
  (`NO_MOVIE_PLAYING`, `SCENE_IS_NOT_A_CONVERSATION`, `LINE_IS_NOT_A_DECISION`,
  `UNKNOWN_DECISION_ID`). As with `readyAction`, the host words these or treats them as its own bug.
- `MovieService.validate` checks the scene graph only (existence, conflicts, cycles). The
  presentation package validates movie text.

### Squaddie Conditions

Squaddies can have temporary or permanent Conditions that alter their combat stats and movement.

#### Mechanical Effects

| Condition | Effect                                       | Where Applied                                                                |
| --------- | -------------------------------------------- | ---------------------------------------------------------------------------- |
| ARMOR     | Reduces chance to be hit by attacks          | `calculateConditionAmount` → `ProficiencyCalculator.getTargetDefensiveBonus` |
| ABSORB    | Absorbs incoming damage before HP loss       | `dealDamageToSquaddie` via `drainAbsorbConditionsBySource`                   |
| SLOWED    | Reduces maximum action points at turn start  | `getMaximumActionPoints`                                                     |
| ELUSIVE   | Allows movement through unfriendly squaddies | `CoordinateMapAStarAdapter.canMoveToSquaddieLocation`                        |
| HUSTLE    | Reduces movement costs to a minimum of 1     | `CoordinateMapAStarAdapter.getCoordinateMapSearchLimitsFromSquaddie`         |

#### Condition Sources

Each condition carries a `source`: `NONE | ITEM | PHYSICAL | ELEMENTAL | SPIRITUAL`.

The source controls how multiple conditions of the same type stack:

- **Same type, same source**: only the largest positive value and the largest negative value apply.
  Adding a weaker condition of the same type and source has no effect. Adding a stronger one
  replaces it.
- **Same type, different sources**: the effective amount is the sum of the dominant value per source
  (largest positive + largest negative per source, then summed across sources).

`SquaddieConditionService.calculateEffectiveAmount` (`squaddieCondition.ts`) implements this logic
for all game-logic paths. A binary condition counts as 1.

#### Binary vs. Quantified Conditions

- **Binary conditions** (ELUSIVE, HUSTLE, OFF_GUARD): the `amount` field is `undefined`. The
  condition is either active or not; an `amount` given to one is ignored. OFF_GUARD always lowers
  Armor by 1.
- **Quantified conditions** (ARMOR, ABSORB, SLOWED): the `amount` field holds
  `{ current: number; base: number | undefined }`.
    - `current` is the value used in calculations. It decreases when the condition absorbs damage
      (ABSORB) or is dispelled/treated.
    - `base` controls renewal behavior (see below).

#### Duration and Decay

A condition's `limit` field is either `undefined` (permanent, never expires) or
`{ duration: number; decaysAt: TSquaddieConditionDecaysAt }`.

`decaysAt` determines when the duration ticks down:

| Value        | Ticks down when…                                                 |
| ------------ | ---------------------------------------------------------------- |
| `TURN_END`   | The owning squaddie's affiliation exits its `*_TURN_END` phase   |
| `TURN_START` | The owning squaddie's affiliation exits its `*_TURN_START` phase |

When duration reaches 0 the condition is removed.

#### Amount Renewal

When duration ticks down (and the condition is still alive), `current` is restored to `base`:

- **`base: undefined`** — the condition is permanent in amount; `current` only decreases from
  damage absorption. It is removed when `current ≤ 0` from damage, but not from dispel/treat.
- **`base: N`** — each time the duration ticks down (while duration > 0), `current` resets to `N`.
  This models regenerating shields or recurring effects.

Dispelling or treating a condition changes only `current`; `base` is always preserved.

---

## Known Gaps

The following systems are **not yet implemented** and are required for a complete playable mission.

### Gap 1 — Enemy AI (No automated decision-making, DONE)

Enemy squaddies have turns allocated in the turn structure, but no logic decides what they do.
Required:

- A strategy interface that receives the current `InMissionSummary` and returns a `ReadiedAction`.
- A default "simple aggressor" strategy: find the nearest hostile, move toward them, use the
  highest-damage action available, then end turn.
- The `MissionEngine` must call the AI strategy during `ENEMY_TURN` (and `ALLY_TURN` and `NONE_TURN` for
  autonomous allies) and automatically advance when the strategy is done.

Eventually the AI strategy will be replaced with a more sophisticated AI system, but for now, the simple aggressor
strategy will suffice.

### Gap 2 — Affiliation Turn Controller (Who drives each phase? DONE)

Nothing currently distinguishes "a human controls this phase" from "the engine controls this phase."
Required:

- A `TurnController` concept that can calculate which squaddies are controlled by a HUMAN or AI. By default, PLAYER
  squaddies are controlled by a HUMAN, while ENEMY, ALLY, and NONE squaddies are controlled by the AI.
- TurnController pays attention to debug settings that can override controls on a per-affiliation or per squaddie basis.
- During an AI-controlled phase the engine auto-generates and executes actions without waiting for
  external input.
- During a human-controlled phase the engine waits for `readyAction()` / `executeReadiedAction()`
  calls from the outside.
- This enables allied squaddies to be autonomous (AI-controlled ALLY affiliation) while the player
  only controls PLAYER squaddies.

### Gap 3 — Status Effect Processing at Turn End (DONE)

Conditions are tracked on squaddies but are never automatically processed.
Required:

- On `*_TURN_END` for each affiliation: iterate all squaddies of that affiliation, tick down
  condition durations, and expire conditions whose duration reaches zero.
- Conditions with on-tick effects (e.g., ABSORB shields refreshing, SLOWED movement reduction) must
  be recalculated when they change.
- `MissionTurnService` or a new `ConditionDecayService` should own this logic, called by the engine
  at the right phase transition.
- During the `*_TURN_START` phase for each affiliation, some conditions will apply their effects. (For example, SLOWED
  would be applied to reduce the number of action points for a squaddie.)

### Gap 4 — Condition Effects in Calculations (DONE)

Eventually there will be new conditions.

- `SquaddieActionResultCalculator` must query active conditions on actor and target when computing
  net damage and movement.

### Gap 5 — LINE and CONE Area Targeting (DONE)

Shape constants are defined but area expansion is not implemented.
Required:

- Given an origin coordinate and a direction (for LINE/CONE), generate the set of coordinates the
  action affects.
- CONE requires a direction parameter. This game uses a Hexagonal Grid, so we can use 1 of 6 directions.
- CONE requires a width parameter. This will indicate how wide the cone will spread. A width of 0 would collapse into a
  line. A width of 1 would expand into 2 more directions, so a direction of right would spread into upright and
  downright. A width of 3 or more is a complete circle (6 directions total).
- LINE requires a width parameter. A width of 0 is the minimum width. A width of 1 would expand 2 more lines. A line
  pointing to the right would have 3 lines going to the right, one above and below the squaddie.
- `SquaddieActionValidationService` and the calculator must accept a set of target coordinates, not
  just one.

Red Blob Games has a great explanation of drawing lines.
https://www.redblobgames.com/grids/hexagons/implementation.html#line-drawing

CONE is a **filled wedge**, not a sparse set of boundary rays — at width 1 and range 2 it covers all 9 hexes in the
"1+3+5" pattern (every hex up to `range` hexes away whose angle from the actor falls within the cone's span), not
just the 7 hexes that lie exactly on the 3 boundary directions ("1+3+3"). Implemented as two layers, mirroring the
existing BLOOM/LINE split: `CoordinateShapeService.calculateCoordinates` (`src/coordinateMap/shape.ts`) is the
pure-geometry generator (no terrain, no actor lookup) used for unit testing the raw shape math;
`AoeTargetResolutionService.resolveAoeTargets` (`src/squaddieAction/calculate/aoe/aoeTargetResolutionService.ts`) is
the terrain-aware, actor-position-aware resolver actually used during play. CONE's main direction is derived from
the actor's position and the aim/click coordinate via `CoordinateCalculator.getNearestDirection` — snapped to the
nearest of the 6 major directions using cube-coordinate dot products — rather than being a stored field on the
action definition, matching how LINE already derives its direction from the aim point.

The wedge is filled by decomposing its angular span into 60° triangular sectors, one per pair of _adjacent_ hex
directions from `main - width` to `main + width` (`CoordinateCalculator.getConeSectorDirectionPairs`; width 3 spans
all 6 directions and closes into a full circle, matching BLOOM's radius fill exactly). Each sector is filled using
its two boundary directions as basis vectors: every hex `a·direction1 + b·direction2` with `a, b ≥ 0` and
`a + b ≤ range` belongs to the sector, and its hex-distance from the origin is exactly `a + b`. Sectors are unioned
(deduping shared boundary hexes) to produce the filled wedge; width 0 is a special case with no sector (just the
single ray along the main direction, since a wedge needs two boundary directions to span).

Occlusion is resolved **per target hex**, not per boundary ray: `AoeTargetResolutionService` casts a line of sight
from the actor to every hex in the filled wedge (reusing `calculateEveryCoordinateInLine`) and excludes a hex if a
wall/pit lies on that line before reaching it. This is memoized in a single `Map<coordinate, Reachable|Unreachable>`
shared across all the lines traced for one resolution call (analogous to A\*'s visited-node set): once a coordinate
along a line is resolved, walking any other line that passes through it reuses the cached answer instead of
rechecking terrain, and once a line hits a blocker every remaining coordinate on that same line is marked
unreachable without individual checks. This generalizes the old "each ray is blocked independently" rule (a wall
still only shadows the hexes behind it along its own line, so hexes on other lines are unaffected) to every hex in
the wedge, not just the ones lying exactly on a boundary ray. Every hex in the wedge includes the actor's own tile by
default; `SquaddieAction.targeting.affiliationRelationship.self` (already used by BLOOM/LINE) is what determines
whether the actor actually counts as a valid target.

### Gap 6 — Complete Turn Advancement in the Engine (DONE)

`MissionEngine` does not fully drive the turn lifecycle end-to-end.
Required:

- After all squaddies in the active affiliation have used all action points (or explicitly ended
  their turn), automatically advance to the next phase.
- Trigger condition decay (Gap 3) on `*_TURN_END` transitions.
- Trigger AI action generation (Gap 1) on `ENEMY_TURN` and `ALLY_TURN` entries.
- Evaluate objectives after each action and at turn boundaries.

### Gap 7 — Explicit End-Turn Action (DONE)

No mechanism exists for a squaddie (or the engine) to formally end that squaddie's turn and pass
control.

We have the "default-end-turn" action that spends all action points.

Required:

- An "end turn" signal on `MissionEngine` that marks the current squaddie's action points as
  exhausted.
- Once all squaddies in the active affiliation are exhausted, phase advances automatically.

### Gap 8 — Serialization Round-Trip

Partial serialization helpers exist but a full save/load round-trip is not implemented.
Required:

- Each Manager exposes `serialize()` / `deserialize()` methods producing plain JSON-compatible objects.
- `MissionEngine` serializes its complete state so the host application can pause and resume.

### Gap 9 — Mission Statistics and Dialogue Text Substitution

Mission dialogue (via the Movie engine) has no way to report what happened during the mission —
damage dealt, healing received, turn count, and similar per-mission totals cannot be shown to the
player in a post-mission report or mid-mission cutscene.

Required:

- A `MissionStatistics` data object tracking PLAYER-affiliation totals: damage dealt, damage taken,
  damage absorbed, healing received, critical hits dealt, critical hits taken.
- Statistics update immutably as each action result is applied (per the architecture's "Data
  Objects are immutable" principle), not via in-place mutation.
- A generic `{TOKEN}` text-substitution mechanism that resolves tokens like `{TURN_COUNT}` and
  `{DAMAGE_DEALT_BY_PLAYER_TEAM}` against `MissionState`/`MissionStatistics`. The engine supplies
  the values through `MissionEngine.getTextSubstitutionTokens()`; the host runs the substitution.
- Elapsed wall-clock time (`{TIME_ELAPSED}`) is a presentation-layer concern — this engine has no
  frame loop — so the host supplies that token rather than the engine owning a clock.

#### Text Substitution

Logic owns only the token codes and their values: `MissionTextSubstitutionToken` (with `AVAILABLE`)
and `MissionEngine.getTextSubstitutionTokens()`. Token codes are bare names like `TURN_COUNT`, not
`{TURN_COUNT}`. The `{...}` expression language, `TextSubstitutionService` (`substitute` and
`validate`) and `LocalizedText` live in the presentation package (`fell-desert-presentation-layer`,
subpaths `/textSubstitution` and `/localization`).

---

## Test Harness Mission

The test harness mission is a minimal but complete battle used to validate all game systems
end-to-end. It does not need to be balanced or fun — it must exercise every phase of play.

### Scenario

- **Map**: 5×5 grid; Has a mixture of tile types including pits, walls and difficult terrain.
- **Player squad**: one squaddie (`Lini`) — PLAYER affiliation, 5 HP. 1 Armor. More BODY and SOUL than MIND.
    - Actions: a melee attack ("Scimitar", 1 AP, MELEE, SUCCESS → 2 damage),
      a melee heal (Heal, 2 AP, heals 2 Hit Points. Always succeeds. Target Self and Friends.)
- **Enemy squad**: one squaddie (`Slither Demon`) — ENEMY affiliation, 2 HP.
    - Actions: a melee attack ("Bite", 1 AP, MELEE, SUCCESS → 2 damage).
- **Objectives**:
    - Defeat all enemies → MISSION_ENDS (win).
    - Lini is KO'd → MISSION_FAILURE (loss).

### Playthrough

1. Turn 1 — Player phase: player moves Lini adjacent to Goblin, then uses Longsword.
2. Turn 1 — Enemy phase: AI moves Slither Demon to Lini, uses Bite.
3. Turn 2 — Player phase: player uses Scimitar (Slither Demon now in range). Enemy is KO'd.
4. Engine detects "Defeat all enemies" objective is met → mission ends with win.

Each step must work through `MissionEngine`'s public API with no direct manager calls.

---

## Implementation Plan

### Phase 1 — End-Turn and Turn Advancement (Gap 6, Gap 7) (DONE)

**Goal**: The engine can drive a complete turn cycle without manual phase management from outside.

Tasks:

1. Add `endSquaddieTurn(inBattleSquaddieId)` to `MissionEngine`. Mark the squaddie's action points
   as 0 and record in history.
2. After every action execution in `MissionEngine`, check whether all active-affiliation squaddies
   are exhausted. If yes, call `MissionTurnService.advanceToNextPhase()`.
3. Advance phase automatically through `*_TURN_START` and `*_TURN_END` bookends; only pause at
   `*_TURN` phases if there are results to show or awaiting input or AI.
4. Write integration tests covering: player advances turn when exhausted; engine skips empty
   affiliations; objectives are evaluated at turn end.

### Phase 2 — Condition Decay (Gap 3) (DONE)

**Goal**: Conditions expire correctly at turn end and their duration is maintained per-turn.

Tasks:

1. Add a single function to `MissionManager`:
   `processEndOfAffiliationTurn(affiliation, inBattleSquaddieManager) → updated manager state`.
2. Decrement duration on all conditions belonging to squaddies of the given affiliation.
   InBattleSquaddieService.reduceConditionDurationsByOneRound does this for an individual squaddie.
3. Remove conditions with duration ≤ 0.
4. Call from Phase 1's turn-advance logic on each `*_TURN_END` event.
5. Tests: condition expires after N turns; permanent conditions (no duration) are unchanged.

### Phase 3 — Condition Effects in Combat (Gap 4) (DONE)

**Goal**: Active conditions change damage and movement calculations.

Tasks:

1. Update `SquaddieActionForecastCalculator` with the same condition checks so previews are accurate.
2. Tests: each condition's mechanical effect, including edge cases (absorb absorbs partial damage).

### Phase 4 — Affiliation Turn Controller (Gap 2) (DONE)

**Goal**: The engine knows which phases are human-controlled and which are AI-controlled.

Tasks:

1. Define `TurnControllerType`: HUMAN | AI.
2. Add `affiliationControllers: Map<SquaddieAffiliation, TurnControllerType>` to `MissionState` constructor.
3. Add `squaddieControllers: Map<BattleSquaddieId, TurnControllerType>` to `MissionState` constructor.
4. When the engine gets to a new phase, it must look for any squaddies with HUMAN controller types. Look for
   squaddieControllers or for affiliationControllers.
5. When the engine discovers a HUMAN controllable squaddie during the current phase who can act, it exposes
   `readyAction()` / `executeReadiedAction()` as before.
6. When the engine discovers no HUMAN controllable squaddies (or no HUMAN squaddies can act), it queues AI action
   generation instead of waiting.
7. Tests: if the phase has all human squaddies, the engine waits; If the phase has a mix of human and AI squaddies, it
   waits; If the phase has a mix but all human squaddies ended their turn, the AI takes over. A phase with all AI
   squaddies auto-advances.

### Phase 5 — Enemy AI — Simple Aggressor (Gap 1, DONE)

**Goal**: Enemy and autonomous ally squaddies take sensible actions without human input.

Tasks:

1. Define `AiStrategy` interface:
   `decideAction(summary: InMissionSummary, actorIds: {inBattle, outOfBattle}): ReadiedAction`.
2. Implement `SimpleAggressorStrategy`:
   a. Find nearest hostile squaddie (Manhattan distance or A\* cost).
   b. If not adjacent: generate movement action toward target, consuming movement action points.
   c. If adjacent or in range: choose highest base-damage attack action within remaining action
   points.
   d. If no action available: end turn.
3. Register strategy per affiliation in the engine. Default: ENEMY → SimpleAggressorStrategy,
   ALLY → SimpleAggressorStrategy (can be overridden).
4. The engine calls `decideAction()` iteratively until the squaddie's action points are exhausted,
   then calls `endSquaddieTurn()`.
5. Tests: Slither Demon moves toward player; Slither Demon attacks when in range; Slither Demon ends turn when out of
   AP.

### Phase 6 — LINE and CONE Area Targeting (Gap 5, DONE)

**Goal**: Actions with LINE or CONE shapes affect all tiles in the projected area.

Tasks:

1. Implement `AreaTargetCalculator.getAffectedCoordinates(origin, direction, shape, range, width)`.
   Superseded — see Gap 5 above for the two functions actually shipped (`CoordinateShapeService.calculateCoordinates`
   for pure geometry, `AoeTargetResolutionService.resolveAoeTargets` for terrain/actor-aware resolution).
2. Update `SquaddieActionValidationService` to validate area targets.
3. Update `SquaddieActionResultCalculator` to produce one `TargetResult` per affected tile that
   contains a living squaddie.
4. Tests: line hits exactly the tiles in a row; cone expands correctly; blocked tiles are excluded.

### Phase 7 — Serialization Round-Trip (Gap 8)

**Goal**: Full mission state can be saved and restored as plain JSON.

Tasks:

1. Each Manager implements `serialize() → SerializedT` and a static `deserialize(data) → Manager`.
2. `MissionEngine` exposes `serialize()` and static `MissionEngine.deserialize(data)`.
3. Tests: serialize then deserialize yields identical state; actions can continue after reload.

### Phase 8 — Mission Statistics and Text Substitution (Gap 9)

**Goal**: Dialogue text can report mission outcomes (damage, healing, critical hits, turn count) via
`{TOKEN}` substitution, without the engine needing to own real-time clock state.

Tasks:

1. Add a `MissionStatistics` data object (`src/mission/missionStatistics.ts`) with fields
   `damageDealtByPlayerTeam`, `damageTakenByPlayerTeam`, `damageAbsorbedByPlayerTeam`,
   `healingReceivedByPlayerTeam`, `criticalHitsDealtByPlayerTeam`, `criticalHitsTakenByPlayerTeam`.
   `MissionStatisticsService.new()` defaults all fields to 0; every update function returns a new
   `MissionStatistics` — immutable, unlike the mutable class-based version in the old prototype
   (`2022-10-14 Torrin Demo/src/battle/missionStatistics/missionStatistics.ts`).
2. Add `MissionState.missionStatistics?: MissionStatistics`, initialized when the mission starts.
   Add the field to `missionStateSchema` and to `MissionStateService.serialize()` / `deserialize()`.
3. Add `MissionStatisticsService.recordActionResult({ missionStatistics, actorAffiliation,
targetAffiliation, damageNet, damageAbsorbed, healingNet, degreeOfSuccess }) → MissionStatistics`.
   Only PLAYER-affiliation actors/targets update the stats (matches the old prototype's scope;
   tracking ALLY/ENEMY/NONE stats is a future extension, not required for parity).
4. Call `recordActionResult` once per target from wherever `MissionManager.useActionAndGetResults`
   resolves its `targetResults` map (it already carries `degreeOfSuccess` and
   `squaddieChanges` per target; look up each squaddie's affiliation via
   `InBattleSquaddieManager.getSquaddieAffiliation`). Sum `damage.net` / `damage.absorbed` and
   `healing.net` across a target's `squaddieChanges` before recording. Increment the
   critical-hit counters when `degreeOfSuccess === DegreeOfSuccess.CRITICAL`.
5. Add `src/movie/textSubstitution.ts`: `TextSubstitutionService.substitute(text, tokens:
Record<string, string>) → string`. Do a single pass per token rather than the old prototype's
   `while (any token remains)` loop — a substituted value can never reintroduce a token, so looping
   is unneeded complexity and a latent infinite-loop risk.
6. In `MissionEngine`, add a private token-builder mapping `{TURN_COUNT}` →
   `missionManager.missionState.turn` and the six stat tokens → the matching `missionStatistics`
   fields (formatted as strings), reusing the old prototype's token names for continuity:
   `{DAMAGE_DEALT_BY_PLAYER_TEAM}`, `{DAMAGE_TAKEN_BY_PLAYER_TEAM}`,
   `{DAMAGE_ABSORBED_BY_PLAYER_TEAM}`, `{HEALING_RECEIVED_BY_PLAYER_TEAM}`,
   `{CRITICAL_HITS_DEALT_BY_PLAYER_TEAM}`, `{CRITICAL_HITS_TAKEN_BY_PLAYER_TEAM}`. Accept an
   optional `extraTokens: Record<string, string>` so a host application can inject `{TIME_ELAPSED}`
   or other presentation-layer values without the engine tracking a clock.
7. Run substitution over `ConversationSceneStatus.text` and `DecisionLine` prompt/option text at
   the `MissionEngine.getMovieStatus()` boundary (not inside `MovieSceneConversationService`) so
   the `movie` layer doesn't need to import from `mission`.
8. Tests: stats accumulate correctly across multiple actions and turns; only PLAYER-affiliation
   damage/healing/critical-hits are counted; substitution resolves multiple and duplicate tokens in
   one string; unresolved tokens are left as-is; `missionStatistics` round-trips through
   serialize/deserialize.

> **Superseded**: step 5 no longer applies. Text substitution, later an expression parser, moved to
> the presentation package — see "Text Substitution" above. Token identifiers are bare names
> (`TURN_COUNT`, not `{TURN_COUNT}`).

> **Superseded**: steps 6 and 7 no longer apply. Movie text left logic, so `getMovieStatus()` runs no
> substitution and takes no `extraTokens`. `MissionEngine.getTextSubstitutionTokens()` returns the
> token values as numbers and the host runs the substitution — see "Movies" above.

---

## Future Considerations (Out of Scope for Initial Playable Mission)

### Multiple Attack Penalty (DONE)

To discourage repeated attacks with a weapon, actions taken in a given turn get an increasing penalty.

- The first attack action has no penalty.
- The second attack action gets a -3 penalty to its attack.
- Attacks after the second get a -6 penalty. This is usually enough to discourage attacking a third time.

Attacks that use these proficiencies will by default increase the MAP.
ProficiencyType.WEAPON_NATURAL
ProficiencyType.WEAPON_SIMPLE
ProficiencyType.WEAPON_MARTIAL

Squaddie Actions can

- Contribution (how much MAP is applied?)
- Applies (does MAP apply to the action?)
  There are non-weapon actions that do apply MAP.

### Saving Throws

We've done attack/skill rolls so far. The actor rolls 2d6 and has to beat the target's defense.

But there is the opposite: The actor's action sets a target number, and the targets have to beat it.

### Every +1 matters

If an attack would have hit, but misses due to an ARMOR condition, we should report that the attack was
Blocked/Absorbed/Dodged.
Conditions that affect chances to hit will have to have some kind of verb associated with them.

We should send a value representing the verb, instead of a raw string. The client is responsible for displaying the
verb.

- Shield: "Blocked"
- Parry: "Parried"
- Defensive Stance: "Dodged"

SquaddieActions that increase ARMOR can assign an Enum indicating which verb should be assigned.

When resolving which action to use, choose based on a priority. If the user has this verb available use it:

- Dodged
- Parried
- Blocked
- Absorbed

### Other

- **Multiplayer**: multiple human controllers on separate affiliations.
- **Scripted objectives**: lua-style or data-driven criteria for complex win conditions.
- **Character progression**: experience, leveling, permanent attribute gains.
- **Equipment upgrading**: item enhancement between missions.
- **Map hazards**: environmental damage zones or interactive terrain.
- **Difficulty scaling**: modifier tables applied per-affiliation.
