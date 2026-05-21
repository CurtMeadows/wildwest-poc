/**
 * Battle Store — Zustand State Machine
 *
 * Single source of truth for all in-battle state. Manages phase transitions,
 * delegates pure calculations to battleEngine.ts, and drives QTE flow.
 *
 * Rules:
 *   - All phase transitions go through _setPhase()
 *   - setTimeout callbacks always call get() for fresh state — never close
 *     over stale values from outer scope
 *   - No React, no component logic lives here
 */

import { create } from "zustand";
import type {
  BattleAction,
  BattleCharacter,
  BattleEnemy,
  BattleLogEntry,
  BattlePhase,
  BattleState,
  DamageEvent,
} from "./types";
import {
  calculateDamage,
  calculateIncomingDamage,
  getTurnOrder,
  runEnemyAI,
  canAffordAction,
  formatAttackLog,
  formatDefenseLog,
  formatGuardLog,
  formatFleeLog,
  rollFlee,
} from "./battleEngine";
import { gradeQte, getCommandConfig } from "./actionCommands";

// ---------------------------------------------------------------------------
// Phase timing durations (ms)
// ---------------------------------------------------------------------------

const PHASE_DURATION = {
  INTRO: 1200,
  TURN_START: 400,
  ENEMY_TURN: 800,
  PLAYER_ANIM: 600,
  ENEMY_ANIM: 600,
  APPLY_EFFECTS: 800,
  CHECK_STATUS: 300,
} as const;

// ---------------------------------------------------------------------------
// Unique ID generator for log entries and damage events
// ---------------------------------------------------------------------------

let _seq = 0;
const uid = (): string => `${Date.now()}_${++_seq}`;

// ---------------------------------------------------------------------------
// Initial state
// ---------------------------------------------------------------------------

const INITIAL_STATE: BattleState = {
  phase: "IDLE",
  player: null,
  enemy: null,
  turnQueue: [],
  currentActor: null,
  atbTicks: { player: 0, enemy: 0 },
  pendingPlayerAction: null,
  pendingEnemyAction: null,
  qteConfig: null,
  qteResult: null,
  qteActive: false,
  qteStartTime: null,
  damageEvents: [],
  log: [],
  playerIsGuarding: false,
  battleEndReason: null,
};

// ---------------------------------------------------------------------------
// Store type
// ---------------------------------------------------------------------------

interface BattleActions {
  // Public API — called by components
  startBattle: (player: BattleCharacter, enemy: BattleEnemy) => void;
  resetBattle: () => void;
  selectAction: (action: BattleAction) => void;
  resolveQte: (pressTimeMs: number) => void;
  expireQte: () => void;

  // Internal transitions — prefixed _ to signal they are not UI-facing
  _setPhase: (phase: BattlePhase) => void;
  _applyDamage: (
    target: "player" | "enemy",
    amount: number,
    damageType: DamageEvent["damageType"],
    isCritical?: boolean,
  ) => void;
  _advanceTurn: () => void;
  _runEnemyTurn: () => void;
  _addLog: (text: string, type: BattleLogEntry["type"]) => void;
  _clearDamageEvent: (id: string) => void;
}

type BattleStore = BattleState & BattleActions;

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useBattleStore = create<BattleStore>()((set, get) => ({
  ...INITIAL_STATE,

  // ─────────────────────────────────────────────────────────────────────────
  // startBattle
  // ─────────────────────────────────────────────────────────────────────────

  startBattle: (player, enemy) => {
    // Deep-copy combatants so the source data objects are never mutated.
    const playerCopy: BattleCharacter = {
      ...player,
      statusEffects: [],
    };
    const enemyCopy: BattleEnemy = {
      ...enemy,
      actions: [...enemy.actions],
      statusEffects: [],
    };

    const { queue, remainingTicks } = getTurnOrder(playerCopy, enemyCopy, 6);

    set({
      ...INITIAL_STATE,
      phase: "INTRO",
      player: playerCopy,
      enemy: enemyCopy,
      turnQueue: queue,
      atbTicks: remainingTicks,
      currentActor: queue[0] ?? "player",
      log: [
        {
          id: uid(),
          text: `A ${enemyCopy.name} appears!`,
          type: "system",
          timestamp: Date.now(),
        },
      ],
    });

    setTimeout(() => {
      get()._setPhase("TURN_START");
      setTimeout(() => {
        const { currentActor } = get();
        if (currentActor === "player") {
          get()._setPhase("PLAYER_TURN");
        } else {
          get()._runEnemyTurn();
        }
      }, PHASE_DURATION.TURN_START);
    }, PHASE_DURATION.INTRO);
  },

  // ─────────────────────────────────────────────────────────────────────────
  // resetBattle
  // ─────────────────────────────────────────────────────────────────────────

  resetBattle: () => set(INITIAL_STATE),

  // ─────────────────────────────────────────────────────────────────────────
  // selectAction  — called by ActionMenu when player picks an action
  // ─────────────────────────────────────────────────────────────────────────

  selectAction: (action) => {
    const { phase, player } = get();
    if (phase !== "PLAYER_TURN" || !player) return;

    set({ pendingPlayerAction: action });

    // ── Guard ──────────────────────────────────────────────────────────────
    if (action.type === "guard") {
      set({ playerIsGuarding: true });
      get()._addLog(formatGuardLog(player.name), "action");
      // No QTE, no attack animation — hand straight to the enemy.
      setTimeout(() => get()._runEnemyTurn(), PHASE_DURATION.TURN_START);
      return;
    }

    // ── Flee ───────────────────────────────────────────────────────────────
    if (action.type === "flee") {
      get()._addLog(action.flavor, "action");
      const escaped = rollFlee();
      get()._addLog(formatFleeLog(player.name, escaped), escaped ? "result" : "system");
      if (escaped) {
        set({ battleEndReason: "fled" });
        get()._setPhase("VICTORY");
      } else {
        setTimeout(() => get()._runEnemyTurn(), PHASE_DURATION.TURN_START);
      }
      return;
    }

    // ── Attack / Magic ─────────────────────────────────────────────────────
    if (!canAffordAction(player, action)) {
      get()._addLog(`Not enough MP for ${action.label}!`, "system");
      return;
    }

    // Deduct MP cost immediately.
    set((state) => ({
      player: state.player
        ? { ...state.player, mp: state.player.mp - action.mpCost }
        : null,
    }));

    const config = getCommandConfig(action);
    if (!config) {
      // commandType NONE on an attack/magic — should not happen with current
      // data, but handle gracefully: treat as SKIPPED QTE.
      get()._addLog(action.flavor, "action");
      get()._setPhase("PLAYER_ANIM");
      setTimeout(() => {
        const { player: p, enemy: e } = get();
        if (!p || !e) return;
        const dmg = calculateDamage(p, action, "SKIPPED", e);
        get()._applyDamage("enemy", dmg, action.type === "magic" ? "magic" : "physical");
        get()._addLog(formatAttackLog(action, "SKIPPED", dmg), "damage");
        get()._setPhase("APPLY_EFFECTS");
        setTimeout(() => get()._advanceTurn(), PHASE_DURATION.APPLY_EFFECTS);
      }, PHASE_DURATION.PLAYER_ANIM);
      return;
    }

    get()._addLog(action.flavor, "action");
    set({
      qteConfig: config,
      qteActive: true,
      qteStartTime: Date.now(),
      qteResult: null,
    });
    get()._setPhase("ACTION_COMMAND");
  },

  // ─────────────────────────────────────────────────────────────────────────
  // resolveQte  — called by ActionCommand when SPACE is pressed
  // ─────────────────────────────────────────────────────────────────────────

  resolveQte: (pressTimeMs) => {
    const { phase, qteConfig, qteActive } = get();
    if (!qteActive || !qteConfig) return;

    const result = gradeQte(pressTimeMs, qteConfig);
    set({ qteResult: result, qteActive: false, qteStartTime: null });

    // Log the QTE outcome label.
    const label =
      result === "PERFECT" ? "PERFECT!" : result === "GOOD" ? "Good!" : "Miss...";
    if (label) get()._addLog(label, "qte");

    // ── Player attacked (ACTION_COMMAND) ───────────────────────────────────
    if (phase === "ACTION_COMMAND") {
      get()._setPhase("PLAYER_ANIM");

      setTimeout(() => {
        // Always read fresh state inside callbacks.
        const { player: p, enemy: e, pendingPlayerAction: act } = get();
        if (!p || !e || !act) return;

        const dmg = calculateDamage(p, act, result, e);
        get()._applyDamage(
          "enemy",
          dmg,
          act.type === "magic" ? "magic" : "physical",
          result === "PERFECT",
        );
        get()._addLog(formatAttackLog(act, result, dmg), "damage");
        get()._setPhase("APPLY_EFFECTS");

        setTimeout(() => get()._advanceTurn(), PHASE_DURATION.APPLY_EFFECTS);
      }, PHASE_DURATION.PLAYER_ANIM);
      return;
    }

    // ── Enemy attacked, player dodging (DEFENSE_COMMAND) ──────────────────
    if (phase === "DEFENSE_COMMAND") {
      get()._setPhase("ENEMY_ANIM");

      setTimeout(() => {
        const { player: p, enemy: e, pendingEnemyAction: act, playerIsGuarding } = get();
        if (!p || !e || !act) return;

        const dmg = calculateIncomingDamage(e, act, result, p, playerIsGuarding);
        get()._applyDamage("player", dmg, "physical", result === "PERFECT");
        get()._addLog(formatDefenseLog(act, result, dmg), "damage");
        get()._setPhase("APPLY_EFFECTS");

        setTimeout(() => get()._advanceTurn(), PHASE_DURATION.APPLY_EFFECTS);
      }, PHASE_DURATION.ENEMY_ANIM);
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  // expireQte  — called by ActionCommand when the timer runs out
  // ─────────────────────────────────────────────────────────────────────────

  expireQte: () => {
    const { qteActive, qteConfig } = get();
    if (!qteActive || !qteConfig) return;
    // Treat an expired timer as a press well past the window — always MISS.
    get().resolveQte(qteConfig.durationMs + 1);
  },

  // ─────────────────────────────────────────────────────────────────────────
  // _setPhase
  // ─────────────────────────────────────────────────────────────────────────

  _setPhase: (phase) => set({ phase }),

  // ─────────────────────────────────────────────────────────────────────────
  // _applyDamage  — mutates HP and queues a floating damage event
  // ─────────────────────────────────────────────────────────────────────────

  _applyDamage: (target, amount, damageType, isCritical = false) => {
    const eventId = uid();

    set((state) => {
      const event: DamageEvent = {
        id: eventId,
        target,
        amount,
        damageType,
        isCritical,
      };

      if (target === "enemy" && state.enemy) {
        return {
          enemy: { ...state.enemy, hp: Math.max(0, state.enemy.hp - amount) },
          damageEvents: [...state.damageEvents, event],
        };
      }

      if (target === "player" && state.player) {
        return {
          player: { ...state.player, hp: Math.max(0, state.player.hp - amount) },
          damageEvents: [...state.damageEvents, event],
        };
      }

      return {};
    });
  },

  // ─────────────────────────────────────────────────────────────────────────
  // _advanceTurn  — resolves round end, checks win/lose, queues next actor
  // ─────────────────────────────────────────────────────────────────────────

  _advanceTurn: () => {
    get()._setPhase("CHECK_STATUS");

    setTimeout(() => {
      const { player: p, enemy: e } = get();
      if (!p || !e) return;

      // ── Win / lose check ─────────────────────────────────────────────────
      if (e.hp <= 0) {
        set({ battleEndReason: "victory" });
        get()._setPhase("VICTORY");
        return;
      }

      if (p.hp <= 0) {
        set({ battleEndReason: "defeat" });
        get()._setPhase("DEFEAT");
        return;
      }

      // ── Rebuild turn queue and pick the next actor ───────────────────────
      const { queue: newQueue, remainingTicks } = getTurnOrder(p, e, 6, get().atbTicks);
      const nextActor = newQueue[0] ?? "player";

      set({
        turnQueue: newQueue,
        atbTicks: remainingTicks,
        currentActor: nextActor,
        pendingPlayerAction: null,
        pendingEnemyAction: null,
        qteConfig: null,
        qteResult: null,
        qteActive: false,
        qteStartTime: null,
      });

      get()._setPhase("TURN_START");

      setTimeout(() => {
        const { currentActor } = get();

        if (currentActor === "player") {
          // Clear guard flag at the start of the player's next turn.
          set({ playerIsGuarding: false });
          get()._setPhase("PLAYER_TURN");
        } else {
          get()._runEnemyTurn();
        }
      }, PHASE_DURATION.TURN_START);
    }, PHASE_DURATION.CHECK_STATUS);
  },

  // ─────────────────────────────────────────────────────────────────────────
  // _runEnemyTurn  — AI picks action, sets up DEFENSE_COMMAND QTE (or skips)
  // ─────────────────────────────────────────────────────────────────────────

  _runEnemyTurn: () => {
    const { enemy: e, player: p } = get();
    if (!e || !p) return;

    get()._setPhase("ENEMY_TURN");

    const action = runEnemyAI(e, p);
    set({ pendingEnemyAction: action });
    get()._addLog(action.flavor, "action");

    setTimeout(() => {
      // Re-read state — player HP may have changed due to a prior flee log.
      const { enemy: freshEnemy, player: freshPlayer } = get();
      if (!freshEnemy || !freshPlayer) return;

      const config = getCommandConfig(action);

      if (!config) {
        // Enemy used a NONE-command action (e.g. Skeleton Brace — no attack).
        // No QTE, no damage. Proceed straight to effects → advance.
        get()._setPhase("APPLY_EFFECTS");
        setTimeout(() => get()._advanceTurn(), PHASE_DURATION.APPLY_EFFECTS);
        return;
      }

      // Arm the dodge QTE.
      set({
        qteConfig: config,
        qteActive: true,
        qteStartTime: Date.now(),
        qteResult: null,
      });
      get()._setPhase("DEFENSE_COMMAND");
    }, PHASE_DURATION.ENEMY_TURN);
  },

  // ─────────────────────────────────────────────────────────────────────────
  // _addLog  — appends a BattleLogEntry, capped at 20 to prevent growth
  // ─────────────────────────────────────────────────────────────────────────

  _addLog: (text, type) => {
    set((state) => ({
      log: [
        ...state.log,
        { id: uid(), text, type, timestamp: Date.now() },
      ].slice(-20),
    }));
  },

  // ─────────────────────────────────────────────────────────────────────────
  // _clearDamageEvent  — consumed by DamageNumber after animation completes
  // ─────────────────────────────────────────────────────────────────────────

  _clearDamageEvent: (id) => {
    set((state) => ({
      damageEvents: state.damageEvents.filter((ev) => ev.id !== id),
    }));
  },
}));
