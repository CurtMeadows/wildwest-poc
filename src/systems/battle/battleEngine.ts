/**
 * Battle Engine — Pure Logic
 *
 * All functions are pure: they take data in and return data out.
 * No React, no Zustand, no side effects, no imports beyond ./types.
 * This makes them trivially testable and completely decoupled from rendering.
 */

import type {
  BattleAction,
  BattleCharacter,
  BattleEnemy,
  EnemyAction,
  QteResult,
} from "./types";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/**
 * Damage multipliers applied to player attacks based on QTE performance.
 * SKIPPED is used for actions with commandType === 'NONE' (no QTE).
 */
export const ATTACK_QTE_MULTIPLIERS: Record<QteResult, number> = {
  PERFECT: 1.5,
  GOOD: 1.2,
  MISS: 0.8,
  SKIPPED: 1.0,
};

/**
 * Incoming damage multipliers applied based on dodge QTE performance.
 * A PERFECT parry negates all damage. SKIPPED means no dodge was attempted
 * (e.g. the player used Guard on their own turn but missed the dodge input).
 */
export const DODGE_DAMAGE_MULTIPLIERS: Record<QteResult, number> = {
  PERFECT: 0.0,
  GOOD: 0.25,
  MISS: 1.0,
  SKIPPED: 1.0,
};

/**
 * ATB tick threshold. A combatant acts when their accumulated ticks reach this.
 */
const ATB_THRESHOLD = 100;

/**
 * Small random variance added to every damage result to prevent fights
 * feeling deterministic. Range: -1 to +1.
 */
const rollVariance = (): number => Math.floor(Math.random() * 3) - 1;

// ---------------------------------------------------------------------------
// calculateDamage
// ---------------------------------------------------------------------------

/**
 * Calculates the final damage dealt by a player action against an enemy.
 *
 * Formula:
 *   base   = attacker.atk × action.baseDamageMultiplier × qte_multiplier
 *   raw    = floor(base) − (magic ignores DEF, physical subtracts it) + variance
 *   final  = max(1, raw)   ← guaranteed minimum 1 damage on a hit
 *
 * Magic bypasses the enemy's DEF stat entirely.
 */
export function calculateDamage(
  attacker: BattleCharacter,
  action: BattleAction,
  qteResult: QteResult,
  defender: BattleEnemy,
): number {
  const qteMultiplier = ATTACK_QTE_MULTIPLIERS[qteResult];
  const base = attacker.atk * action.baseDamageMultiplier * qteMultiplier;
  const defReduction = action.type === "magic" ? 0 : defender.def;
  const raw = Math.floor(base) - defReduction + rollVariance();
  return Math.max(1, raw);
}

// ---------------------------------------------------------------------------
// calculateIncomingDamage
// ---------------------------------------------------------------------------

/**
 * Calculates the final damage received by the player from an enemy action.
 *
 * The dodge QTE result is the primary modifier — a PERFECT parry reduces
 * incoming damage to 0 regardless of other factors.
 *
 * Guard stacks multiplicatively on top of the dodge result: if the player
 * is guarding AND misses the dodge, they still take only 50% of full damage.
 *
 * Formula:
 *   base         = enemy.atk × action.baseDamageMultiplier
 *   after_dodge  = floor(base − player.def + variance) × dodge_multiplier
 *   after_guard  = after_dodge × (playerIsGuarding ? 0.5 : 1.0)
 *   final        = max(0, floor(after_guard))  ← can be 0 on perfect parry
 */
export function calculateIncomingDamage(
  enemy: BattleEnemy,
  action: EnemyAction,
  dodgeResult: QteResult,
  player: BattleCharacter,
  playerIsGuarding: boolean,
): number {
  const dodgeMultiplier = DODGE_DAMAGE_MULTIPLIERS[dodgeResult];
  const base = enemy.atk * action.baseDamageMultiplier;
  const afterDef = base - player.def + rollVariance();
  const afterDodge = Math.floor(afterDef * dodgeMultiplier);
  const guardMultiplier = playerIsGuarding ? 0.5 : 1.0;
  const afterGuard = Math.floor(afterDodge * guardMultiplier);
  return Math.max(0, afterGuard);
}

// ---------------------------------------------------------------------------
// getTurnOrder
// ---------------------------------------------------------------------------

export interface AtbTicks {
  player: number;
  enemy: number;
}

export interface TurnOrderResult {
  queue: Array<"player" | "enemy">;
  /** Leftover ticks after the first actor fires — pass back in next call. */
  remainingTicks: AtbTicks;
}

/**
 * Produces an ordered queue of upcoming actors using ATB (Active Time Battle)
 * tick accumulation.
 *
 * Accepts optional `initialTicks` so leftover ticks from the previous turn
 * are carried forward — this ensures the queue is a true running accumulator,
 * not a fresh projection from zero each turn.
 *
 * Returns both the queue and `remainingTicks` (the tick state after the first
 * actor fires). The caller should persist `remainingTicks` and pass it back in
 * on the next call to keep the simulation continuous.
 *
 * Each combatant accumulates ticks equal to their SPD stat per step.
 * When a combatant's ticks reach ATB_THRESHOLD (100), they act and reset.
 * If both cross the threshold on the same step, the higher-SPD combatant
 * acts first (ties go to the player — always player-friendly).
 *
 * @param lookahead      Number of turns to project forward (default 6 for HUD display)
 * @param initialTicks   Carry-over ticks from the previous turn (default 0/0)
 */
export function getTurnOrder(
  player: BattleCharacter,
  enemy: BattleEnemy,
  lookahead: number = 6,
  initialTicks: AtbTicks = { player: 0, enemy: 0 },
): TurnOrderResult {
  const queue: Array<"player" | "enemy"> = [];
  let pTicks = initialTicks.player;
  let eTicks = initialTicks.enemy;

  // Snapshot ticks right after the first actor fires so the store can persist them.
  let remainingTicks: AtbTicks | null = null;

  // Safety cap: prevent infinite loops if both combatants have 0 speed.
  const maxIterations = lookahead * 200;
  let iterations = 0;

  while (queue.length < lookahead && iterations < maxIterations) {
    iterations++;
    pTicks += player.spd;
    eTicks += enemy.spd;

    if (pTicks >= ATB_THRESHOLD && eTicks >= ATB_THRESHOLD) {
      // Both ready on the same tick: higher speed goes first.
      // Equal speed: player goes first (player-friendly tiebreak).
      if (player.spd >= enemy.spd) {
        queue.push("player", "enemy");
      } else {
        queue.push("enemy", "player");
      }
      pTicks -= ATB_THRESHOLD;
      eTicks -= ATB_THRESHOLD;
    } else if (pTicks >= ATB_THRESHOLD) {
      queue.push("player");
      pTicks -= ATB_THRESHOLD;
    } else if (eTicks >= ATB_THRESHOLD) {
      queue.push("enemy");
      eTicks -= ATB_THRESHOLD;
    }

    // Capture tick state immediately after the first entry is added.
    if (remainingTicks === null && queue.length >= 1) {
      remainingTicks = { player: pTicks, enemy: eTicks };
    }
  }

  return {
    queue: queue.slice(0, lookahead),
    remainingTicks: remainingTicks ?? { player: pTicks, enemy: eTicks },
  };
}

// ---------------------------------------------------------------------------
// runEnemyAI
// ---------------------------------------------------------------------------

/**
 * Selects an enemy action using weighted random sampling.
 *
 * The weight table used depends on the enemy's current HP percentage:
 *   > 50% HP → aiWeights.highHp
 *   ≤ 50% HP → aiWeights.lowHp
 *
 * Weights are integer values. The roll is against the cumulative total, so
 * they do not need to sum to any particular value. Actions with a weight of
 * 0 (or undefined) are excluded from selection entirely.
 *
 * Falls back to enemy.actions[0] if no weights are defined (should not happen
 * in production data, but guards against malformed enemy definitions).
 */
export function runEnemyAI(
  enemy: BattleEnemy,
  _player: BattleCharacter,
): EnemyAction {
  const hpPercent = enemy.maxHp > 0 ? enemy.hp / enemy.maxHp : 0;
  const weights = hpPercent > 0.5 ? enemy.aiWeights.highHp : enemy.aiWeights.lowHp;

  type WeightEntry = { action: EnemyAction; threshold: number };
  let total = 0;
  const table: WeightEntry[] = [];

  for (const action of enemy.actions) {
    const weight = weights[action.id] ?? 0;
    if (weight > 0) {
      total += weight;
      table.push({ action, threshold: total });
    }
  }

  if (table.length === 0) {
    // Fallback: all actions equally likely.
    return enemy.actions[Math.floor(Math.random() * enemy.actions.length)] ?? enemy.actions[0];
  }

  const roll = Math.random() * total;
  // Use < threshold (not <=) so the last entry captures roll === total edge case.
  const selected = table.find((entry) => roll < entry.threshold);
  return selected?.action ?? enemy.actions[0];
}

// ---------------------------------------------------------------------------
// canAffordAction
// ---------------------------------------------------------------------------

/**
 * Returns true if the player has enough MP to use the given action.
 * Actions with mpCost === 0 always return true.
 */
export function canAffordAction(
  player: BattleCharacter,
  action: BattleAction,
): boolean {
  return player.mp >= action.mpCost;
}

// ---------------------------------------------------------------------------
// formatAttackLog
// ---------------------------------------------------------------------------

/**
 * Builds the battle log string for a player offensive action.
 *
 * Examples:
 *   "Witch swings her staff! PERFECT! — 52 damage"
 *   "Witch channels ember magic! Good! — 38 damage"
 *   "Witch swings her staff! Miss... — 9 damage"
 */
export function formatAttackLog(
  action: BattleAction,
  qteResult: QteResult,
  damage: number,
): string {
  const qtePart = qteResult !== "SKIPPED" ? ` ${qteResultLabel(qteResult)}` : "";
  return `${action.flavor}${qtePart} — ${damage} damage`;
}

// ---------------------------------------------------------------------------
// formatDefenseLog
// ---------------------------------------------------------------------------

/**
 * Builds the battle log string for an incoming enemy attack after the
 * player's dodge QTE has been resolved.
 *
 * Examples:
 *   "Skeleton lunges with bony claws! Parry! — 0 damage"
 *   "Skeleton lunges with bony claws! Dodge! — 4 damage"
 *   "Skeleton unleashes a Death Rattle! — 22 damage"
 */
export function formatDefenseLog(
  action: EnemyAction,
  dodgeResult: QteResult,
  damage: number,
): string {
  const dodgePart = dodgeLabelForResult(dodgeResult);
  const damagePart = damage === 0 ? "no damage!" : `${damage} damage`;
  return dodgePart
    ? `${action.flavor} ${dodgePart} — ${damagePart}`
    : `${action.flavor} — ${damagePart}`;
}

// ---------------------------------------------------------------------------
// formatGuardLog
// ---------------------------------------------------------------------------

/**
 * Builds the battle log string when the player uses Guard.
 */
export function formatGuardLog(playerName: string): string {
  return `${playerName} raises their guard!`;
}

// ---------------------------------------------------------------------------
// formatFleeLog
// ---------------------------------------------------------------------------

/**
 * Builds the battle log string for a flee attempt.
 */
export function formatFleeLog(playerName: string, success: boolean): string {
  return success
    ? `${playerName} escaped!`
    : `${playerName} tried to flee... but couldn't escape!`;
}

// ---------------------------------------------------------------------------
// rollFlee
// ---------------------------------------------------------------------------

/**
 * Determines whether a flee attempt succeeds.
 * 50% base chance. Isolated here so it can be deterministically stubbed in tests.
 */
export function rollFlee(): boolean {
  return Math.random() < 0.5;
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

function qteResultLabel(result: QteResult): string {
  switch (result) {
    case "PERFECT":
      return "PERFECT!";
    case "GOOD":
      return "Good!";
    case "MISS":
      return "Miss...";
    case "SKIPPED":
      return "";
  }
}

function dodgeLabelForResult(result: QteResult): string {
  switch (result) {
    case "PERFECT":
      return "Parry!";
    case "GOOD":
      return "Dodge!";
    case "MISS":
      return "";
    case "SKIPPED":
      return "";
  }
}
