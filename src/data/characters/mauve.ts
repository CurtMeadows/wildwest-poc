/**
 * Mauve — Player Character Data
 *
 * In-battle stat block and ability list for Mauve, a revolver-wielding gunslinger.
 * These are the starting values for the demo; HP and MP are mutable
 * copies made by the store at battle start (this object is never mutated).
 */

import type { BattleAction, BattleCharacter } from "@/systems/battle/types";

// ---------------------------------------------------------------------------
// Stat Block
// ---------------------------------------------------------------------------

export const MAUVE: BattleCharacter = {
  id: "mauve",
  name: "Mauve",
  hp: 120,
  maxHp: 120,
  mp: 80,
  maxMp: 80,
  /**
   * ATK 18 — deals 14–27 damage on a basic shot before QTE modifier,
   * assuming skeleton DEF of 4 and ±1 variance.
   * PERFECT shot: floor(18 × 1.0 × 1.5) − 4 ± 1 ≈ 23
   * MISS    shot: floor(18 × 1.0 × 0.8) − 4 ± 1 ≈ 11
   */
  atk: 18,
  /**
   * DEF 8 — reduces skeleton's basic strike (ATK 14 × 1.0) to ~6 on a MISS.
   * A PERFECT dodge brings that to 0 regardless of DEF.
   */
  def: 8,
  /**
   * SPD 8 — Violet acts before skeleton (SPD 5) every round.
   * Over 8 lookahead turns the queue is roughly [V, E, V, V, E, V, E, V].
   */
  spd: 8,
  spriteType: "png",
  spriteSrc: "/WitchIdle.png",
  statusEffects: [],
};

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export const MAUVE_ACTIONS: BattleAction[] = [
  {
    id: "attack",
    label: "Shoot",
    type: "attack",
    mpCost: 0,
    /**
     * 1.0× ATK. After QTE and DEF:
     *   PERFECT ≈ 23 dmg  |  GOOD ≈ 18 dmg  |  MISS ≈ 11 dmg
     */
    baseDamageMultiplier: 1.0,
    description: "Fire a single round. No MP cost.",
    commandType: "PRESS_WINDOW",
    flavor: "Mauve draws and fires!",
  },
  {
    id: "magic",
    label: "Hex Shot",
    type: "magic",
    mpCost: 20,
    /**
     * 1.6× ATK, ignores DEF. Harder QTE window than basic shot.
     *   PERFECT ≈ 43 dmg  |  GOOD ≈ 35 dmg  |  MISS ≈ 23 dmg
     * Costs 20 MP — Violet can cast 4 times on a full bar.
     */
    baseDamageMultiplier: 1.6,
    description: "A hexed bullet that ignores armor. Costs 20 MP.",
    commandType: "PRESS_WINDOW",
    flavor: "Mauve fires a hex round!",
  },
  {
    id: "guard",
    label: "Guard",
    type: "guard",
    mpCost: 0,
    baseDamageMultiplier: 0,
    description: "Brace for impact. Halves incoming damage this round.",
    commandType: "NONE",
    flavor: "Mauve steels herself!",
  },
  {
    id: "flee",
    label: "Flee",
    type: "flee",
    mpCost: 0,
    baseDamageMultiplier: 0,
    description: "Attempt to escape. 50% success rate.",
    commandType: "NONE",
    flavor: "Mauve makes a run for it!",
  },
];
