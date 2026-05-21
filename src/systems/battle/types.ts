/**
 * Battle System — Type Definitions
 *
 * Single source of truth for all battle-related TypeScript types.
 * No imports. No side effects. Pure types only.
 */

// ---------------------------------------------------------------------------
// Phase Machine
// ---------------------------------------------------------------------------

/**
 * Every possible state the battle can be in.
 * Transitions are managed exclusively by the Zustand store.
 */
export type BattlePhase =
  | "IDLE" //              Battle not yet started
  | "INTRO" //             Entry animation playing
  | "TURN_START" //        Determining who acts next, updating turn queue HUD
  | "PLAYER_TURN" //       ActionMenu visible, waiting for player input
  | "ACTION_COMMAND" //    Player chose attack/magic — QTE timing bar active
  | "PLAYER_ANIM" //       QTE resolved, player attack animation playing
  | "ENEMY_TURN" //        Enemy AI resolving action (~800ms pause + log message)
  | "DEFENSE_COMMAND" //   Enemy attacking — dodge/parry QTE active
  | "ENEMY_ANIM" //        Dodge QTE resolved, enemy attack animation playing
  | "APPLY_EFFECTS" //     HP values draining, damage numbers floating
  | "CHECK_STATUS" //      Checking win/lose conditions after effects applied
  | "VICTORY" //           Player won — VictoryScreen shown
  | "DEFEAT"; //           Player lost — DefeatScreen shown

// ---------------------------------------------------------------------------
// Action Command (QTE) Types
// ---------------------------------------------------------------------------

/**
 * The two QTE variants used in the demo.
 *
 * PRESS_WINDOW   — Sweeping indicator bar; press SPACE when inside the green zone.
 *                  Used for all player offensive actions.
 *
 * DODGE_WINDOW   — Incoming enemy indicator slides toward the player sprite;
 *                  press SPACE at the right moment to dodge or parry.
 *                  Used for all enemy offensive actions.
 *
 * NONE           — No QTE. Used for Guard and Flee actions.
 */
export type ActionCommandType = "PRESS_WINDOW" | "DODGE_WINDOW" | "NONE";

/**
 * The four possible outcomes of a QTE interaction.
 *
 * PERFECT  — Press landed in the center "perfect" sub-zone.
 * GOOD     — Press landed in the outer portion of the window.
 * MISS     — Press landed outside the window entirely (or too early/late).
 * SKIPPED  — Action had NONE command type; no interaction required.
 */
export type QteResult = "PERFECT" | "GOOD" | "MISS" | "SKIPPED";

/**
 * Configuration describing the timing properties of a single QTE instance.
 * Stored in actionCommands.ts; referenced by BattleAction and EnemyAction.
 */
export interface ActionCommandConfig {
  type: ActionCommandType;
  /** Total duration of the QTE in milliseconds */
  durationMs: number;
  /**
   * Fraction of durationMs at which the input window opens (0.0 – 1.0).
   * For DODGE_WINDOW this is when the dodge zone becomes active.
   */
  windowStartPct: number;
  /**
   * Fraction of durationMs at which the input window closes (0.0 – 1.0).
   * For DODGE_WINDOW this is the moment of impact.
   */
  windowEndPct: number;
  /**
   * Width of the "perfect" sub-zone as a fraction of the total duration.
   * For PRESS_WINDOW: centered inside the window.
   * For DODGE_WINDOW: the last perfectZonePct% of the window (just before impact).
   */
  perfectZonePct: number;
  /** Scales how fast the sweeping indicator moves. 1.0 = normal. */
  indicatorSpeedMultiplier: number;
}

/**
 * The damage/outcome modifier applied based on QTE performance.
 */
export interface QteBonus {
  /** Multiplied against the base damage calculation */
  damageMultiplier: number;
  /** Display label shown on screen ("PERFECT!", "Good!", "Miss...") */
  label: string;
  /** Cosmetic style score — tracked for future combo/style systems */
  stylePoints: number;
}

// ---------------------------------------------------------------------------
// Status Effects
// ---------------------------------------------------------------------------

/**
 * A temporary effect applied to a combatant that persists across turns.
 * onTurnEnd is called during CHECK_STATUS for each remaining effect.
 */
export interface StatusEffect {
  id: string;
  label: string;
  /** Turns remaining. Decremented at the end of each full round. */
  duration: number;
  /**
   * Optional callback executed at the end of a turn.
   * Receives the target for mutation (e.g., applying poison damage).
   * Intentionally typed loosely here; runtime implementations will cast.
   */
  onTurnEnd?: (targetId: string) => void;
}

// ---------------------------------------------------------------------------
// Combatants
// ---------------------------------------------------------------------------

/**
 * The player character's in-battle representation.
 * Separate from any overworld or dialogue representation.
 */
export interface BattleCharacter {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  /** Base physical attack power */
  atk: number;
  /** Flat damage reduction applied to incoming physical attacks */
  def: number;
  /** Determines turn order priority */
  spd: number;
  spriteType: "png";
  /** Path to the sprite in /public/ (e.g. "/WitchIdle.png") */
  spriteSrc: string;
  statusEffects: StatusEffect[];
}

/**
 * An enemy combatant. Uses inline SVG for rendering.
 */
export interface BattleEnemy {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  spriteType: "svg";
  /** AI decision weights at each HP threshold */
  aiWeights: AiWeights;
  /** All actions this enemy can perform */
  actions: EnemyAction[];
  statusEffects: StatusEffect[];
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

/**
 * A player-selectable battle action shown in the ActionMenu.
 */
export interface BattleAction {
  id: string;
  /** Display text shown on the ActionMenu button */
  label: string;
  type: "attack" | "magic" | "guard" | "flee";
  /** MP deducted when this action is selected */
  mpCost: number;
  /**
   * Multiplied against the attacker's ATK stat to determine base damage.
   * 0 for guard and flee (no damage).
   */
  baseDamageMultiplier: number;
  /** Shown in tooltip or appended to battle log entry */
  description: string;
  /** Which QTE type is triggered when this action is used */
  commandType: ActionCommandType;
  /** Narrative text logged when this action is chosen ("Witch swings her staff!") */
  flavor: string;
}

/**
 * An action available to an enemy combatant.
 */
export interface EnemyAction {
  id: string;
  label: string;
  type: "attack" | "power_attack" | "defend";
  baseDamageMultiplier: number;
  /** Which QTE the player must respond to during this enemy action */
  commandType: ActionCommandType;
  /** Narrative text logged when the enemy uses this action */
  flavor: string;
}

// ---------------------------------------------------------------------------
// AI
// ---------------------------------------------------------------------------

/**
 * Probability weights for enemy AI decisions, keyed by HP threshold.
 * Keys are EnemyAction IDs. Values are integer weights (not percentages —
 * the AI rolls against the cumulative total, so they need not sum to 100).
 */
export interface AiWeights {
  /** Weights used when enemy HP is above 50% */
  highHp: Record<string, number>;
  /** Weights used when enemy HP is at or below 50% */
  lowHp: Record<string, number>;
}

// ---------------------------------------------------------------------------
// Battle Events
// ---------------------------------------------------------------------------

/**
 * A single entry in the scrolling battle log.
 */
export interface BattleLogEntry {
  /** Unique identifier (timestamp string is sufficient for the demo) */
  id: string;
  text: string;
  type: "action" | "qte" | "damage" | "system" | "result";
  timestamp: number;
}

/**
 * A damage or heal event emitted during APPLY_EFFECTS.
 * Consumed by DamageNumber components; cleared from the store after rendering.
 */
export interface DamageEvent {
  id: string;
  target: "player" | "enemy";
  amount: number;
  damageType: "physical" | "magic" | "heal";
  isCritical: boolean;
}

// ---------------------------------------------------------------------------
// Full Battle State (Zustand store shape)
// ---------------------------------------------------------------------------

/**
 * The complete shape of the Zustand battle store.
 * All components read from this; the store's action methods mutate it.
 */
export interface BattleState {
  // --- Phase ---
  phase: BattlePhase;

  // --- Combatants ---
  player: BattleCharacter | null;
  enemy: BattleEnemy | null;

  // --- Turn tracking ---
  /**
   * Upcoming actors for the next N turns.
   * Displayed as a row of icons in BattleHUD.
   * Rebuilt by battleEngine.getTurnOrder() after each turn using persistent ticks.
   */
  turnQueue: Array<"player" | "enemy">;
  currentActor: "player" | "enemy" | null;
  /**
   * Persistent ATB tick accumulators. Carried forward between turns so
   * leftover ticks are never lost and the queue is a true running simulation.
   */
  atbTicks: { player: number; enemy: number };

  // --- Pending actions ---
  /** Set when the player selects from ActionMenu */
  pendingPlayerAction: BattleAction | null;
  /** Set by the enemy AI resolver */
  pendingEnemyAction: EnemyAction | null;

  // --- QTE state ---
  qteConfig: ActionCommandConfig | null;
  qteResult: QteResult | null;
  qteActive: boolean;
  /** Timestamp (from Date.now()) recorded when the QTE becomes active */
  qteStartTime: number | null;

  // --- Visual events ---
  /**
   * Damage/heal events waiting to be rendered as floating numbers.
   * Components consume these and call _clearDamageEvent(id) after animating.
   */
  damageEvents: DamageEvent[];

  // --- Log ---
  log: BattleLogEntry[];

  // --- Round state ---
  /**
   * True when the player used Guard this round.
   * Reduces incoming physical damage by 50% and tightens the DEFENSE_COMMAND
   * perfect zone. Cleared at the start of the next player turn.
   */
  playerIsGuarding: boolean;

  /**
   * Sub-result for flee attempts and similar non-standard outcomes.
   * Used by BattleResult to display appropriate messaging.
   */
  battleEndReason: "victory" | "defeat" | "fled" | null;
}
