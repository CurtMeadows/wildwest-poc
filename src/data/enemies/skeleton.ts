/**
 * Skeleton — Demo Enemy Data
 *
 * Stat block, action list, and AI weights for the skeleton enemy.
 * Uses inline SVG for rendering (no external sprite file required).
 *
 * Tuning targets:
 *   - A fight with average QTE performance lasts 4–6 rounds
 *   - A skilled player (mostly PERFECTs + parries) wins in 3–4 rounds
 *   - A struggling player (mostly MISSes) can still win but it's close
 */

import type { BattleEnemy } from "@/systems/battle/types";

export const SKELETON: BattleEnemy = {
  id: "skeleton",
  name: "Skeleton",
  hp: 100,
  maxHp: 100,
  /**
   * ATK 14 — on a MISS dodge (full damage, no guard):
   *   Basic strike:  floor(14 × 1.0) − player.def(8) ± 1 ≈  6–8 dmg
   *   Power attack:  floor(14 × 1.8) − player.def(8) ± 1 ≈ 17–19 dmg
   */
  atk: 14,
  /**
   * DEF 4 — reduces witch's basic attack by 4.
   * Magic ignores this entirely.
   */
  def: 4,
  /**
   * SPD 5 — slower than witch (SPD 8). Skeleton acts second in most rounds
   * and gets fewer turns over time.
   */
  spd: 5,
  spriteType: "svg",

  // ---------------------------------------------------------------------------
  // AI Weights
  // ---------------------------------------------------------------------------
  /**
   * Weights are integer values summed for a cumulative roll.
   * highHp: HP > 50% (>50 out of 100)
   * lowHp:  HP ≤ 50% (≤50 out of 100)
   *
   * At low HP the skeleton panics: power attacks spike to 45% and basic
   * attacks drop, making it more dangerous but also more predictable.
   */
  aiWeights: {
    highHp: {
      skeletonAttack:      70, // ~70% — predictable, teaches the player dodge timing
      skeletonPowerAttack: 15, // ~15% — occasional spike of danger
      skeletonDefend:      15, // ~15% — wastes a turn, gives player breathing room
    },
    lowHp: {
      skeletonAttack:      35, // ~35%
      skeletonPowerAttack: 45, // ~45% — desperate, aggressive
      skeletonDefend:      20, // ~20%
    },
  },

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------
  actions: [
    {
      id: "skeletonAttack",
      label: "Bone Strike",
      type: "attack",
      /**
       * 1.0× ATK. On a MISS dodge: ~6 dmg. On GOOD dodge: ~1–2 dmg. PERFECT: 0 dmg.
       */
      baseDamageMultiplier: 1.0,
      commandType: "DODGE_WINDOW",
      flavor: "Skeleton lunges with bony claws!",
    },
    {
      id: "skeletonPowerAttack",
      label: "Death Rattle",
      type: "power_attack",
      /**
       * 1.8× ATK. Faster QTE window and tighter perfect zone — harder to parry.
       * On a MISS dodge: ~17–19 dmg. Can significantly swing the fight.
       */
      baseDamageMultiplier: 1.8,
      commandType: "DODGE_WINDOW",
      flavor: "Skeleton unleashes a Death Rattle!",
    },
    {
      id: "skeletonDefend",
      label: "Brace",
      type: "defend",
      baseDamageMultiplier: 0,
      commandType: "NONE",
      flavor: "Skeleton hunches defensively.",
    },
  ],

  statusEffects: [],
};
