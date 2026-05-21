/**
 * Action Commands — QTE Configs & Grading Logic
 *
 * Defines the timing properties for every QTE in the demo and exports the
 * grading function that converts a raw press timestamp into a QteResult.
 *
 * No React, no Zustand. Pure data and pure functions only.
 */

import type { ActionCommandConfig, BattleAction, EnemyAction, QteBonus, QteResult } from "./types";

/**
 * Floating-point epsilon used in zone boundary comparisons.
 * Prevents off-by-one failures when a press time converts to a pct that is
 * infinitesimally above/below a computed boundary due to IEEE 754 rounding.
 * At a 1500ms QTE duration this is ~0.0000015ms — imperceptible to players.
 */
const BOUNDARY_EPSILON = 1e-9;

// ---------------------------------------------------------------------------
// QTE Timing Configs
// ---------------------------------------------------------------------------

/**
 * Named configs for every offensive action in the demo.
 * Keyed by action ID so the store can look them up with getCommandConfig().
 *
 * Tuning notes:
 *   durationMs          — total time the QTE is on screen
 *   windowStartPct      — fraction of durationMs at which input window opens
 *   windowEndPct        — fraction of durationMs at which input window closes
 *   perfectZonePct      — width of perfect sub-zone (fraction of total duration)
 *                         PRESS_WINDOW: centered inside the window
 *                         DODGE_WINDOW: anchored to the end of the window (just before impact)
 *   indicatorSpeedMultiplier — visual-only; scales how fast the sweep animates
 */
export const ACTION_COMMANDS: Record<string, ActionCommandConfig> = {
  // Player — basic staff strike
  // Generous window, slow indicator. Forgiving for new players.
  attack: {
    type: "PRESS_WINDOW",
    durationMs: 1800,
    windowStartPct: 0.45,
    windowEndPct: 0.70,
    perfectZonePct: 0.15,
    indicatorSpeedMultiplier: 1.0,
  },

  // Player — arcane magic blast
  // Shorter duration and tighter window = higher skill ceiling to reward
  // spending MP. Still manageable once the player has muscle memory.
  magic: {
    type: "PRESS_WINDOW",
    durationMs: 1500,
    windowStartPct: 0.40,
    windowEndPct: 0.65,
    perfectZonePct: 0.12,
    indicatorSpeedMultiplier: 1.1,
  },

  // Enemy — Skeleton basic attack (Bone Strike)
  // Standard dodge window, predictable speed.
  skeletonAttack: {
    type: "DODGE_WINDOW",
    durationMs: 1400,
    windowStartPct: 0.70,
    windowEndPct: 0.92,
    perfectZonePct: 0.10,
    indicatorSpeedMultiplier: 1.0,
  },

  // Enemy — Skeleton power attack (Death Rattle)
  // Faster animation, tighter perfect zone. Punishes the player harder
  // for a MISS. Tests whether the player has calibrated their timing.
  skeletonPowerAttack: {
    type: "DODGE_WINDOW",
    durationMs: 1200,
    windowStartPct: 0.72,
    windowEndPct: 0.93,
    perfectZonePct: 0.08,
    indicatorSpeedMultiplier: 1.2,
  },
};

// ---------------------------------------------------------------------------
// gradeQte
// ---------------------------------------------------------------------------

/**
 * Converts a raw press timestamp into a QteResult by comparing the press
 * position (as a fraction of durationMs) against the config's window zones.
 *
 * PRESS_WINDOW grading:
 *   Outside window             → MISS
 *   Inside window, outer zone  → GOOD
 *   Inside window, center zone → PERFECT  (centered sub-zone of width perfectZonePct)
 *
 * DODGE_WINDOW grading:
 *   Before window opens        → MISS  (too early)
 *   After window closes        → MISS  (too late — already took the hit)
 *   Inside window, early zone  → GOOD
 *   Inside window, final zone  → PERFECT  (last perfectZonePct% of total duration)
 *
 * Edge cases:
 *   pressTimeMs < 0            → MISS
 *   pressTimeMs > durationMs   → MISS  (timer already expired)
 *   config.type === 'NONE'     → always returns SKIPPED (should not normally be called)
 *
 * @param pressTimeMs  Milliseconds elapsed since the QTE started when SPACE was pressed
 * @param config       The ActionCommandConfig for the current QTE
 */
export function gradeQte(
  pressTimeMs: number,
  config: ActionCommandConfig,
): QteResult {
  if (config.type === "NONE") {
    return "SKIPPED";
  }

  // Clamp to valid range; anything outside is an automatic miss.
  if (pressTimeMs < 0 || pressTimeMs > config.durationMs) {
    return "MISS";
  }

  const pct = pressTimeMs / config.durationMs;

  // Outside the input window entirely.
  if (pct < config.windowStartPct - BOUNDARY_EPSILON || pct > config.windowEndPct + BOUNDARY_EPSILON) {
    return "MISS";
  }

  if (config.type === "PRESS_WINDOW") {
    // Perfect sub-zone is centered within the window.
    const windowCenter = (config.windowStartPct + config.windowEndPct) / 2;
    const halfPerfect = config.perfectZonePct / 2;
    const perfectStart = windowCenter - halfPerfect;
    const perfectEnd = windowCenter + halfPerfect;

    if (pct >= perfectStart - BOUNDARY_EPSILON && pct <= perfectEnd + BOUNDARY_EPSILON) {
      return "PERFECT";
    }
    return "GOOD";
  }

  // DODGE_WINDOW: perfect zone is anchored to the END of the window
  // (the last moment before the attack lands — the "parry" timing).
  const perfectStart = config.windowEndPct - config.perfectZonePct;
  if (pct >= perfectStart - BOUNDARY_EPSILON) {
    return "PERFECT";
  }
  return "GOOD";
}

// ---------------------------------------------------------------------------
// getCommandConfig
// ---------------------------------------------------------------------------

/**
 * Returns the ActionCommandConfig for a given player or enemy action.
 * Returns null when the action has no QTE (commandType === 'NONE').
 *
 * The store calls this when an action is selected to populate qteConfig.
 */
export function getCommandConfig(
  action: BattleAction | EnemyAction,
): ActionCommandConfig | null {
  if (action.commandType === "NONE") {
    return null;
  }
  return ACTION_COMMANDS[action.id] ?? null;
}

// ---------------------------------------------------------------------------
// QTE Result Bonuses
// ---------------------------------------------------------------------------

/**
 * Outcome modifiers for player offensive actions (PRESS_WINDOW).
 * damageMultiplier is applied in battleEngine.calculateDamage().
 */
export const ATTACK_QTE_BONUSES: Record<QteResult, QteBonus> = {
  PERFECT: { damageMultiplier: 1.5, label: "PERFECT!", stylePoints: 3 },
  GOOD:    { damageMultiplier: 1.2, label: "Good!",    stylePoints: 1 },
  MISS:    { damageMultiplier: 0.8, label: "Miss...",  stylePoints: 0 },
  SKIPPED: { damageMultiplier: 1.0, label: "",         stylePoints: 0 },
};

/**
 * Outcome modifiers for incoming enemy attacks (DODGE_WINDOW).
 * damageMultiplier is applied in battleEngine.calculateIncomingDamage().
 * A PERFECT parry reduces incoming damage to zero.
 */
export const DODGE_QTE_BONUSES: Record<QteResult, QteBonus> = {
  PERFECT: { damageMultiplier: 0.0,  label: "Parry!",  stylePoints: 5 },
  GOOD:    { damageMultiplier: 0.25, label: "Dodge!",  stylePoints: 2 },
  MISS:    { damageMultiplier: 1.0,  label: "Hit!",    stylePoints: 0 },
  SKIPPED: { damageMultiplier: 1.0,  label: "",        stylePoints: 0 },
};

/**
 * Returns the appropriate bonus table for the current QTE phase.
 * Used by the store when resolving QTE outcomes.
 *
 * @param isDefense  true when resolving a DODGE_WINDOW (enemy attacking),
 *                   false when resolving a PRESS_WINDOW (player attacking)
 */
export function getBonusTable(isDefense: boolean): Record<QteResult, QteBonus> {
  return isDefense ? DODGE_QTE_BONUSES : ATTACK_QTE_BONUSES;
}
