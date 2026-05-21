# Battle System — Demo Plan

**Project:** `ww` (working title)
**Stage:** Proof of Concept
**Date:** May 2026
**Stack:** Astro 5 + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui

---

## Table of Contents

1. [Overview & Design Goals](#1-overview--design-goals)
2. [New Dependencies](#2-new-dependencies)
3. [File Structure](#3-file-structure)
4. [TypeScript Type System](#4-typescript-type-system)
5. [Battle State Machine](#5-battle-state-machine)
6. [Zustand Store](#6-zustand-store)
7. [Battle Engine (Pure Logic)](#7-battle-engine-pure-logic)
8. [Action Command (QTE) System](#8-action-command-qte-system)
9. [Character & Enemy Data](#9-character--enemy-data)
10. [Component Architecture](#10-component-architecture)
11. [Enemy SVG Design](#11-enemy-svg-design)
12. [Screen Layout](#12-screen-layout)
13. [Damage Formula](#13-damage-formula)
14. [Turn Order System](#14-turn-order-system)
15. [Enemy AI](#15-enemy-ai)
16. [Animation System](#16-animation-system)
17. [Implementation Order](#17-implementation-order)
18. [Future Extensions (Post-Demo)](#18-future-extensions-post-demo)

---

## 1. Overview & Design Goals

### Inspiration

The battle system takes direct inspiration from two games:

- **Paper Mario: The Thousand-Year Door** — Action Commands (QTEs) during attacks and defense, turn-based flow, visual style of presenting choices in a menu at the bottom of the screen, the "style" system rewarding skilled play.
- **Clair Obscur: Expedition 33** — Real-time dodge/parry during enemy turns, timing-based perfect attacks, high skill ceiling on a turn-based foundation.

### Core Design Pillars

1. **Turn-based foundation** — Clear, predictable turn structure. Player always knows who acts next.
2. **Real-time skill layer** — Every action has a QTE that modifies the outcome. Skilled play is rewarded but not required.
3. **Readable at a glance** — HP bars, turn order, log, and battle state must all be instantly parseable.
4. **Expandable architecture** — Systems are modular. Adding a new enemy, ability, or QTE type should not require touching existing logic.
5. **No external game engines** — Pure React DOM rendering over positioned CSS. No canvas, no Phaser, no Three.js. Assets are PNG and SVG.

### What This Demo Proves

A complete battle loop: **witch vs. skeleton on a desert background**. Player chooses actions from a menu, executes QTEs on attack and defense, sees HP drain, floating damage numbers, a battle log, and reaches a victory or defeat screen. Every system is wired together end-to-end.

---

## 2. New Dependencies

Two packages are added. Both are UI/state utilities — neither is a game engine.

### `framer-motion`

```bash
pnpm add framer-motion
```

Used for:
- Sprite animation variants (idle, attack, hit, death)
- QTE bar sweep animation
- Damage number floating animation
- Screen transition animations (battle intro, victory/defeat)
- Menu item hover/press microinteractions

Why not CSS-only: Framer Motion's `variants` system lets us imperatively trigger animation states from the Zustand store (`animate="attack"`, `animate="hit"`), which maps perfectly to the battle phase machine. CSS class swapping for multi-step animations is significantly more brittle.

### `zustand`

```bash
pnpm add zustand
```

Used for:
- Global battle state: phase, HP values, turn queue, log entries, pending action, QTE state, damage events
- Avoids prop drilling through 4-5 component levels
- Allows `BattleLog`, `BattleHUD`, `ActionCommand`, and `BattleScene` to each subscribe only to the slice of state they need
- State mutations are synchronous and predictable

Why not React Context + useReducer: Zustand has no provider boilerplate, subscriptions are per-slice (no unnecessary re-renders), and the devtools integration is superior for debugging a state machine.

---

## 3. File Structure

All new files. Nothing in the existing codebase is modified for the demo (the dialogue system on `/` remains intact).

```
ww/
├── planning-docs/
│   └── battle-system.md               ← this file
│
├── public/
│   ├── WitchIdle.png                  ← existing (player sprite)
│   ├── DesertBackground.png           ← existing (battle background)
│   └── favicon.svg                   ← existing
│
└── src/
    ├── pages/
    │   ├── index.astro                ← existing (dialogue demo, untouched)
    │   └── battle.astro               ← NEW: route at /battle
    │
    ├── systems/
    │   └── battle/
    │       ├── types.ts               ← NEW: all TypeScript interfaces & enums
    │       ├── store.ts               ← NEW: Zustand store (battle state machine)
    │       ├── battleEngine.ts        ← NEW: pure logic (damage, turn order, AI)
    │       └── actionCommands.ts      ← NEW: QTE configs and grading logic
    │
    ├── data/
    │   ├── characters/
    │   │   └── witch.ts               ← NEW: witch stat block & ability list
    │   └── enemies/
    │       └── skeleton.ts            ← NEW: skeleton stat block, AI weights, SVG
    │
    └── components/
        ├── battle/
        │   ├── BattleScene.tsx        ← NEW: root component, reads store, renders all
        │   ├── BattleBackground.tsx   ← NEW: full-bleed DesertBackground.png
        │   ├── CharacterSprite.tsx    ← NEW: WitchIdle.png + Framer Motion variants
        │   ├── EnemySprite.tsx        ← NEW: inline SVG skeleton + motion variants
        │   ├── BattleHUD.tsx          ← NEW: HP/MP bars (shadcn Progress), turn order
        │   ├── ActionMenu.tsx         ← NEW: 4 action buttons (shadcn Button)
        │   ├── ActionCommand.tsx      ← NEW: QTE overlay + spacebar event listener
        │   ├── BattleLog.tsx          ← NEW: scrolling combat text strip
        │   ├── DamageNumber.tsx       ← NEW: floating animated damage number
        │   └── BattleResult.tsx       ← NEW: victory / defeat end screen
        │
        └── ui/                        ← existing shadcn components (untouched)
            ├── button.tsx
            ├── badge.tsx
            ├── card.tsx
            ├── progress.tsx
            └── tooltip.tsx
```

---

## 4. TypeScript Type System

**File:** `src/systems/battle/types.ts`

This is the single source of truth for all battle-related types. No types are inlined into components.

### BattlePhase Enum

The state machine is defined as a string literal union (not a TypeScript enum) so values are readable in devtools and logs.

```typescript
export type BattlePhase =
  | 'IDLE'              // battle not started
  | 'INTRO'             // entry animation playing
  | 'TURN_START'        // determining who acts next
  | 'PLAYER_TURN'       // ActionMenu is shown, waiting for player input
  | 'ACTION_COMMAND'    // player chose attack/magic, QTE is active
  | 'PLAYER_ANIM'       // player attack animation playing, QTE resolved
  | 'ENEMY_TURN'        // enemy AI resolving action (brief pause)
  | 'DEFENSE_COMMAND'   // enemy is attacking, dodge QTE is active
  | 'ENEMY_ANIM'        // enemy attack animation playing after QTE
  | 'APPLY_EFFECTS'     // HP values draining, damage numbers floating
  | 'CHECK_STATUS'      // checking win/lose conditions
  | 'VICTORY'           // player won, VictoryScreen shown
  | 'DEFEAT'            // player lost, DefeatScreen shown
```

### BattleCharacter

The player character's in-battle representation (separate from any overworld/dialogue representation).

```typescript
export interface BattleCharacter {
  id: string
  name: string
  hp: number
  maxHp: number
  mp: number
  maxMp: number
  atk: number          // base physical attack power
  def: number          // damage reduction
  spd: number          // determines turn order
  spriteType: 'png'
  spriteSrc: string    // path to PNG in /public/
  statusEffects: StatusEffect[]
}
```

### BattleEnemy

```typescript
export interface BattleEnemy {
  id: string
  name: string
  hp: number
  maxHp: number
  atk: number
  def: number
  spd: number
  spriteType: 'svg'
  aiWeights: AiWeights  // probability weights per HP threshold
  actions: EnemyAction[]
  statusEffects: StatusEffect[]
}
```

### BattleAction (Player)

```typescript
export interface BattleAction {
  id: string
  label: string            // display text in ActionMenu
  type: 'attack' | 'magic' | 'guard' | 'flee'
  mpCost: number
  baseDamageMultiplier: number  // multiplied against atk stat
  description: string           // shown in tooltip or log
  commandType: ActionCommandType
  flavor: string                // "Witch swings her staff!" — used in battle log
}
```

### EnemyAction

```typescript
export interface EnemyAction {
  id: string
  label: string
  type: 'attack' | 'power_attack' | 'defend'
  baseDamageMultiplier: number
  commandType: ActionCommandType  // what QTE the player must respond to
  flavor: string
}
```

### ActionCommandType

```typescript
export type ActionCommandType =
  | 'PRESS_WINDOW'    // sweeping bar, press spacebar in green zone
  | 'DODGE_WINDOW'    // incoming indicator, press spacebar to parry
  | 'NONE'            // no QTE (guard action, flee attempt)
```

### QteResult

```typescript
export type QteResult = 'PERFECT' | 'GOOD' | 'MISS' | 'SKIPPED'
// SKIPPED = action had NONE command type
```

### ActionCommandConfig

```typescript
export interface ActionCommandConfig {
  type: ActionCommandType
  durationMs: number          // total time the QTE is active
  windowStartPct: number      // % into duration where the good zone starts (0.0–1.0)
  windowEndPct: number        // % into duration where the good zone ends
  perfectZonePct: number      // width of the perfect sub-zone inside the window (centered)
  indicatorSpeedMultiplier: number  // how fast the sweep moves (1.0 = normal)
}
```

### QteBonus

```typescript
export interface QteBonus {
  damageMultiplier: number
  label: string       // "PERFECT!", "Good!", "Miss..."
  stylePoints: number // cosmetic score tracker (future feature)
}
```

### StatusEffect

```typescript
export interface StatusEffect {
  id: string
  label: string
  duration: number    // turns remaining
  onTurnEnd?: (target: BattleCharacter | BattleEnemy) => void
}
```

### BattleLogEntry

```typescript
export interface BattleLogEntry {
  id: string          // nanoid or timestamp string
  text: string
  type: 'action' | 'qte' | 'damage' | 'system' | 'result'
  timestamp: number
}
```

### DamageEvent

```typescript
export interface DamageEvent {
  id: string
  target: 'player' | 'enemy'
  amount: number
  damageType: 'physical' | 'magic' | 'heal'
  isCritical: boolean
}
```

### AiWeights

```typescript
export interface AiWeights {
  highHp: Record<string, number>   // enemyAction.id -> weight (0–100), when HP > 50%
  lowHp: Record<string, number>    // enemyAction.id -> weight, when HP <= 50%
}
```

### BattleState (the full Zustand store shape)

```typescript
export interface BattleState {
  // Phase
  phase: BattlePhase

  // Combatants
  player: BattleCharacter
  enemy: BattleEnemy

  // Turn tracking
  turnQueue: Array<'player' | 'enemy'>  // upcoming 4 turns for HUD display
  currentActor: 'player' | 'enemy' | null

  // Pending action (set when player selects from ActionMenu)
  pendingPlayerAction: BattleAction | null
  pendingEnemyAction: EnemyAction | null

  // QTE
  qteConfig: ActionCommandConfig | null
  qteResult: QteResult | null
  qteActive: boolean

  // Visual events (consumed and cleared by components)
  damageEvents: DamageEvent[]

  // Log
  log: BattleLogEntry[]

  // Guard state (applied for one round when player uses Guard)
  playerIsGuarding: boolean
}
```

---

## 5. Battle State Machine

### Phase Transition Map

```
IDLE
 └─► INTRO                    (on: startBattle())
      └─► TURN_START           (on: intro animation complete)
           │
           ├─► PLAYER_TURN     (if: currentActor === 'player')
           │    └─► ACTION_COMMAND   (on: player selects attack or magic)
           │         └─► PLAYER_ANIM (on: QTE resolved)
           │              └─► APPLY_EFFECTS
           │
           └─► ENEMY_TURN      (if: currentActor === 'enemy')
                └─► DEFENSE_COMMAND  (on: enemy action resolved by AI, ~800ms delay)
                     └─► ENEMY_ANIM  (on: dodge QTE resolved)
                          └─► APPLY_EFFECTS

APPLY_EFFECTS
 └─► CHECK_STATUS
      ├─► TURN_START   (neither combatant at 0 HP)
      ├─► VICTORY      (enemy HP <= 0)
      └─► DEFEAT       (player HP <= 0)
```

### Special Case: Guard and Flee

- **Guard**: Goes directly from `PLAYER_TURN` → `ENEMY_TURN` (no QTE, no attack animation). Sets `playerIsGuarding = true`. This flag reduces incoming damage by 50% and tightens the `DEFENSE_COMMAND` perfect zone.
- **Flee**: Goes directly from `PLAYER_TURN` → `CHECK_STATUS` with a flee roll. On success, sets a `FLED` sub-result and transitions to a modified Victory screen. On failure, logs "Couldn't escape!" and transitions to `ENEMY_TURN`.

### Timing Considerations

Each phase has a minimum duration before the next phase can trigger, to ensure animations complete:

| Phase | Min Duration | Notes |
|---|---|---|
| `INTRO` | 1200ms | Slide-in animation |
| `TURN_START` | 400ms | Turn order indicator update |
| `ENEMY_TURN` | 800ms | AI "thinking" pause + log message |
| `PLAYER_ANIM` | 600ms | Attack lunge and return |
| `ENEMY_ANIM` | 600ms | Enemy attack lunge |
| `APPLY_EFFECTS` | 800ms | HP bar drain + damage numbers |
| `CHECK_STATUS` | 300ms | Brief pause before next turn |

These are managed via `setTimeout` calls in the Zustand store's action methods, not in component `useEffect` hooks.

---

## 6. Zustand Store

**File:** `src/systems/battle/store.ts`

### Store Shape

```typescript
import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { BattleState } from './types'

type BattleStore = BattleState & {
  // Lifecycle
  startBattle: () => void
  resetBattle: () => void

  // Player actions
  selectAction: (action: BattleAction) => void

  // QTE
  resolveQte: (pressTimeMs: number) => void
  expireQte: () => void          // called when timer runs out (auto-MISS)

  // Internal transitions (called by engine, not UI)
  _setPhase: (phase: BattlePhase) => void
  _applyDamage: (target: 'player' | 'enemy', amount: number, type: DamageEvent['damageType']) => void
  _advanceTurn: () => void
  _addLog: (text: string, type: BattleLogEntry['type']) => void
  _clearDamageEvents: () => void
}
```

### Key Action: `selectAction`

```
selectAction(action)
  1. Set pendingPlayerAction = action
  2. If action.type === 'guard':
       Set playerIsGuarding = true
       _addLog("Witch is guarding!")
       _setPhase('ENEMY_TURN')  // skip directly to enemy
  3. If action.type === 'flee':
       Roll flee (50%). Success → VICTORY (fled). Fail → ENEMY_TURN.
  4. If action.type === 'attack' | 'magic':
       Verify MP cost. If insufficient, log error, return.
       Deduct MP.
       Build qteConfig from actionCommands.ts
       Set qteActive = true
       _setPhase('ACTION_COMMAND')
```

### Key Action: `resolveQte`

```
resolveQte(pressTimeMs)
  1. Grade the press using gradeQte() from actionCommands.ts
  2. Set qteResult
  3. Set qteActive = false
  4. If current phase === 'ACTION_COMMAND':
       _setPhase('PLAYER_ANIM')
       After PLAYER_ANIM duration:
         Calculate damage via battleEngine.calculateDamage()
         _applyDamage('enemy', damage, type)
         _addLog(buildAttackLog(action, qteResult, damage))
         _setPhase('APPLY_EFFECTS')
         After APPLY_EFFECTS duration:
           _advanceTurn()
  5. If current phase === 'DEFENSE_COMMAND':
       _setPhase('ENEMY_ANIM')
       After ENEMY_ANIM duration:
         Calculate incoming damage via battleEngine.calculateIncomingDamage()
         _applyDamage('player', damage, 'physical')
         _addLog(buildDefenseLog(enemyAction, qteResult, damage))
         _setPhase('APPLY_EFFECTS')
         After APPLY_EFFECTS duration:
           _advanceTurn()
```

### Key Action: `_advanceTurn`

```
_advanceTurn()
  1. _setPhase('CHECK_STATUS')
  2. Check if enemy.hp <= 0 → VICTORY
  3. Check if player.hp <= 0 → DEFEAT
  4. Otherwise:
       Rebuild turnQueue using battleEngine.getTurnOrder()
       Pop next actor from queue
       Set currentActor
       Reset playerIsGuarding = false (if enemy just acted)
       _setPhase('TURN_START')
       After TURN_START duration:
         If currentActor === 'player' → PLAYER_TURN
         If currentActor === 'enemy':
           pendingEnemyAction = battleEngine.runEnemyAI(enemy, player)
           _addLog(pendingEnemyAction.flavor)
           After ENEMY_TURN duration:
             Set qteConfig for DEFENSE_COMMAND
             Set qteActive = true
             _setPhase('DEFENSE_COMMAND')
```

### Store Initialization

The store is initialized with `null` player and enemy. `startBattle(witch, skeleton)` populates them from the data files, builds the initial turn queue, and transitions to `INTRO`.

---

## 7. Battle Engine (Pure Logic)

**File:** `src/systems/battle/battleEngine.ts`

All functions are pure (no side effects, no React, no Zustand). They take data in and return data out. This makes them trivially testable and reusable.

### `calculateDamage`

```typescript
function calculateDamage(
  attacker: BattleCharacter | BattleEnemy,
  action: BattleAction | EnemyAction,
  qteResult: QteResult,
  defender: BattleCharacter | BattleEnemy,
  defenderIsGuarding: boolean
): number
```

Formula:
```
base    = attacker.atk * action.baseDamageMultiplier
qte     = QTE_MULTIPLIERS[qteResult]   // { PERFECT: 1.5, GOOD: 1.2, MISS: 0.8, SKIPPED: 1.0 }
guard   = defenderIsGuarding ? 0.5 : 1.0
variance = Math.floor(Math.random() * 3) - 1   // -1, 0, or +1
magic   = action.type === 'magic' ? (ignore def) : def

raw   = Math.floor(base * qte * guard) - (action.type === 'magic' ? 0 : defender.def) + variance
final = Math.max(1, raw)
```

### `calculateIncomingDamage`

Alias for `calculateDamage` called from the enemy's perspective. The `qteResult` here is the player's dodge result (PERFECT = 0%, GOOD = 25%, MISS = 100%).

```typescript
function calculateIncomingDamage(
  enemy: BattleEnemy,
  action: EnemyAction,
  dodgeResult: QteResult,
  player: BattleCharacter,
  playerIsGuarding: boolean
): number
```

Dodge multipliers: `{ PERFECT: 0.0, GOOD: 0.25, MISS: 1.0, SKIPPED: 1.0 }`

Note: These are separate from the QTE_MULTIPLIERS used for attack — they have different semantics. Defined as `DODGE_MULTIPLIERS` in types.

### `getTurnOrder`

Returns an array of `'player' | 'enemy'` representing the next N turns, based on speed stats.

```typescript
function getTurnOrder(
  player: BattleCharacter,
  enemy: BattleEnemy,
  lookahead: number = 6
): Array<'player' | 'enemy'>
```

Algorithm:
- Uses a priority queue / tick-accumulation system (similar to ATB in Final Fantasy)
- Each combatant accumulates `speed` ticks per round
- When ticks reach a threshold (100), they act and ticks reset
- `lookahead` simulates N future actions

For the demo (witch spd=8, skeleton spd=5):
- Witch always goes first in a round
- Pattern: `[player, enemy, player, enemy, ...]` with witch acting more often over time

### `runEnemyAI`

```typescript
function runEnemyAI(
  enemy: BattleEnemy,
  player: BattleCharacter
): EnemyAction
```

Algorithm:
```
1. Determine HP threshold: enemy.hp / enemy.maxHp > 0.5 → use highHp weights, else lowHp
2. Build weighted array from enemy.aiWeights[threshold]
3. Roll Math.random() against cumulative weights
4. Return matching EnemyAction from enemy.actions
```

### `buildTurnQueue`

```typescript
function buildTurnQueue(
  player: BattleCharacter,
  enemy: BattleEnemy,
  lookahead: number
): Array<'player' | 'enemy'>
```

Used both to initialize the queue and to rebuild it after each turn (since HP changes can theoretically affect speed in future extensions).

### `canAffordAction`

```typescript
function canAffordAction(
  player: BattleCharacter,
  action: BattleAction
): boolean
// Returns player.mp >= action.mpCost
```

### `formatDamageLog`

```typescript
function formatDamageLog(
  actorName: string,
  actionLabel: string,
  qteResult: QteResult,
  damage: number
): string
// "Witch attacks! PERFECT! — 52 damage"
// "Skeleton lunges! Witch dodged! — 0 damage"
```

---

## 8. Action Command (QTE) System

**File:** `src/systems/battle/actionCommands.ts`

### The Two QTE Types

#### PRESS_WINDOW — Used for player attacks

A horizontal timing bar. A sweeping indicator moves left-to-right over `durationMs`. A highlighted green zone exists between `windowStartPct` and `windowEndPct`. A brighter sub-zone in the center represents the "perfect" window.

The player presses SPACEBAR once. The press time (relative to QTE start, in ms) is recorded and graded.

```
|─────────────────[═══|───]──────────────────|
                   ↑ good zone
                      ↑ perfect sub-zone
 ←── indicator sweeps this direction ──►
```

Visual feedback:
- Green glow pulsing on the zone
- Indicator is a bright vertical line with a slight motion blur
- On press: zone flashes, indicator freezes, result label appears (`PERFECT!` in gold, `Good!` in green, `Miss...` in grey)

#### DODGE_WINDOW — Used for player defense

An enemy silhouette or icon slides in from the right toward the player sprite. A narrow timing window exists just before it "lands" (impacts the player position).

The player presses SPACEBAR once. Pressing too early counts as MISS. Pressing in the window is GOOD. Pressing in the inner window (last ~15% before impact) is PERFECT.

```
      [ENEMY ICON] ──────────────────────► [WITCH]
                                      ↑
                                   dodge zone (spacebar here)
                                         ↑
                                      perfect parry zone
```

Visual feedback:
- Witch sprite shifts into a "brace" stance as the window nears
- On PERFECT: brief white flash on witch, enemy icon bounces back, "Parry!" label
- On GOOD: witch steps back, smaller flash, "Dodge!" label
- On MISS: red flash on witch, "Hit!" label

### ActionCommandConfig Values (Demo)

```typescript
export const ACTION_COMMANDS: Record<string, ActionCommandConfig> = {
  basicAttack: {
    type: 'PRESS_WINDOW',
    durationMs: 1800,
    windowStartPct: 0.45,
    windowEndPct: 0.70,
    perfectZonePct: 0.15,      // center 15% of the window is perfect
    indicatorSpeedMultiplier: 1.0,
  },

  magicAttack: {
    type: 'PRESS_WINDOW',
    durationMs: 1500,          // slightly faster = harder
    windowStartPct: 0.40,
    windowEndPct: 0.65,
    perfectZonePct: 0.12,
    indicatorSpeedMultiplier: 1.1,
  },

  enemyBasicAttack: {
    type: 'DODGE_WINDOW',
    durationMs: 1400,
    windowStartPct: 0.70,      // dodge window opens at 70% of animation
    windowEndPct: 0.92,
    perfectZonePct: 0.10,      // last 10% before impact
    indicatorSpeedMultiplier: 1.0,
  },

  enemyPowerAttack: {
    type: 'DODGE_WINDOW',
    durationMs: 1200,          // faster = harder to dodge
    windowStartPct: 0.72,
    windowEndPct: 0.93,
    perfectZonePct: 0.08,      // tighter perfect zone
    indicatorSpeedMultiplier: 1.2,
  },
}
```

### gradeQte

```typescript
export function gradeQte(
  pressTimeMs: number,
  config: ActionCommandConfig
): QteResult {
  const pct = pressTimeMs / config.durationMs

  if (pct < config.windowStartPct || pct > config.windowEndPct) {
    return 'MISS'
  }

  // Compute perfect sub-zone (centered within window)
  const windowCenter = (config.windowStartPct + config.windowEndPct) / 2
  const halfPerfect = config.perfectZonePct / 2
  const perfectStart = windowCenter - halfPerfect
  const perfectEnd = windowCenter + halfPerfect

  if (pct >= perfectStart && pct <= perfectEnd) {
    return 'PERFECT'
  }

  return 'GOOD'
}
```

Note: For DODGE_WINDOW, the perfect zone is at the *end* of the window (just before impact), not the center. `gradeQte` uses a `type` branch to handle this:

```typescript
// For DODGE_WINDOW: perfect zone is the last perfectZonePct% of the window
if (config.type === 'DODGE_WINDOW') {
  const perfectStart = config.windowEndPct - config.perfectZonePct
  if (pct >= perfectStart && pct <= config.windowEndPct) return 'PERFECT'
  return 'GOOD'
}
```

### QTE Bonuses

```typescript
export const ATTACK_QTE_BONUSES: Record<QteResult, QteBonus> = {
  PERFECT:  { damageMultiplier: 1.5, label: 'PERFECT!',  stylePoints: 3 },
  GOOD:     { damageMultiplier: 1.2, label: 'Good!',     stylePoints: 1 },
  MISS:     { damageMultiplier: 0.8, label: 'Miss...',   stylePoints: 0 },
  SKIPPED:  { damageMultiplier: 1.0, label: '',          stylePoints: 0 },
}

export const DODGE_QTE_BONUSES: Record<QteResult, QteBonus> = {
  PERFECT:  { damageMultiplier: 0.0, label: 'Parry!',   stylePoints: 5 },
  GOOD:     { damageMultiplier: 0.25, label: 'Dodge!',  stylePoints: 2 },
  MISS:     { damageMultiplier: 1.0, label: 'Hit!',     stylePoints: 0 },
  SKIPPED:  { damageMultiplier: 1.0, label: '',         stylePoints: 0 },
}
```

---

## 9. Character & Enemy Data

### Witch (Player Character)

**File:** `src/data/characters/witch.ts`

```typescript
export const WITCH: BattleCharacter = {
  id: 'witch',
  name: 'Witch',
  hp: 120,
  maxHp: 120,
  mp: 80,
  maxMp: 80,
  atk: 18,
  def: 8,
  spd: 8,
  spriteType: 'png',
  spriteSrc: '/WitchIdle.png',
  statusEffects: [],
}

export const WITCH_ACTIONS: BattleAction[] = [
  {
    id: 'attack',
    label: 'Attack',
    type: 'attack',
    mpCost: 0,
    baseDamageMultiplier: 1.0,
    description: 'A basic staff strike.',
    commandType: 'PRESS_WINDOW',
    flavor: 'Witch swings her staff!',
  },
  {
    id: 'magic',
    label: 'Magic',
    type: 'magic',
    mpCost: 20,
    baseDamageMultiplier: 1.6,
    description: 'A burst of arcane energy. Ignores defense.',
    commandType: 'PRESS_WINDOW',
    flavor: 'Witch channels ember magic!',
  },
  {
    id: 'guard',
    label: 'Guard',
    type: 'guard',
    mpCost: 0,
    baseDamageMultiplier: 0,
    description: 'Brace for impact. Reduces incoming damage this round.',
    commandType: 'NONE',
    flavor: 'Witch raises her guard!',
  },
  {
    id: 'flee',
    label: 'Flee',
    type: 'flee',
    mpCost: 0,
    baseDamageMultiplier: 0,
    description: 'Attempt to escape. 50% success rate.',
    commandType: 'NONE',
    flavor: 'Witch tries to escape!',
  },
]
```

### Skeleton (Demo Enemy)

**File:** `src/data/enemies/skeleton.ts`

Stats tuned so the fight takes ~4-6 rounds and feels fair.

```typescript
export const SKELETON: BattleEnemy = {
  id: 'skeleton',
  name: 'Skeleton',
  hp: 100,
  maxHp: 100,
  atk: 14,
  def: 4,
  spd: 5,
  spriteType: 'svg',
  aiWeights: {
    highHp: { skeletonAttack: 70, skeletonPowerAttack: 15, skeletonDefend: 15 },
    lowHp:  { skeletonAttack: 35, skeletonPowerAttack: 45, skeletonDefend: 20 },
  },
  actions: [
    {
      id: 'skeletonAttack',
      label: 'Bone Strike',
      type: 'attack',
      baseDamageMultiplier: 1.0,
      commandType: 'DODGE_WINDOW',
      flavor: 'Skeleton lunges with bony claws!',
    },
    {
      id: 'skeletonPowerAttack',
      label: 'Death Rattle',
      type: 'power_attack',
      baseDamageMultiplier: 1.8,
      commandType: 'DODGE_WINDOW',
      flavor: 'Skeleton unleashes a Death Rattle!',
    },
    {
      id: 'skeletonDefend',
      label: 'Brace',
      type: 'defend',
      baseDamageMultiplier: 0,
      commandType: 'NONE',
      flavor: 'Skeleton hunches defensively.',
    },
  ],
  statusEffects: [],
}
```

---

## 10. Component Architecture

### Component Responsibilities

| Component | Phase(s) Visible | Zustand Slices Read | Props |
|---|---|---|---|
| `BattleScene` | All | `phase` | none (reads all) |
| `BattleBackground` | All | none | none |
| `CharacterSprite` | All | `phase`, `player.hp` | none |
| `EnemySprite` | All | `phase`, `enemy.hp` | none |
| `BattleHUD` | All except INTRO | `player`, `enemy`, `turnQueue` | none |
| `ActionMenu` | `PLAYER_TURN` | `player.mp`, `pendingPlayerAction` | none |
| `ActionCommand` | `ACTION_COMMAND`, `DEFENSE_COMMAND` | `qteConfig`, `qteActive` | none |
| `BattleLog` | All | `log` | none |
| `DamageNumber` | `APPLY_EFFECTS` | `damageEvents` | none |
| `BattleResult` | `VICTORY`, `DEFEAT` | `phase`, `player.hp` | none |

All components use `useBattleStore` (the Zustand hook) directly. No prop drilling.

### BattleScene.tsx

The root component. Mounted by `battle.astro` via `client:load`. Responsible for:
1. Calling `startBattle(WITCH, SKELETON)` on mount
2. Setting up the global keyboard listener for spacebar (delegates to `ActionCommand`)
3. Rendering all sub-components in the correct z-order

```
<div class="relative h-svh w-svw overflow-hidden">
  <BattleBackground />          {/* z-0: full-bleed image */}
  <EnemySprite />               {/* z-10: right side, above background */}
  <CharacterSprite />           {/* z-10: left side */}
  <DamageNumbers />             {/* z-20: floating numbers */}
  <BattleHUD />                 {/* z-30: top overlay */}
  <BattleLog />                 {/* z-30: bottom-left log strip */}
  <ActionMenu />                {/* z-40: bottom panel (conditional) */}
  <ActionCommand />             {/* z-50: center overlay (conditional) */}
  <BattleResult />              {/* z-60: full-screen overlay (conditional) */}
</div>
```

### ActionMenu.tsx

Renders 4 action buttons using shadcn `Button`. Layout: 2×2 grid on small screens, 4-wide on desktop.

Each button:
- Shows action label + MP cost (if > 0) using shadcn `Badge`
- Disabled if `player.mp < action.mpCost`
- On click: calls `store.selectAction(action)`
- Shows description in a shadcn `Tooltip` on hover

Only visible when `phase === 'PLAYER_TURN'`. Uses Framer Motion `AnimatePresence` for slide-up/slide-down transition.

### ActionCommand.tsx

The most complex component. Responsibilities:
1. Subscribes to `qteActive`, `qteConfig`, `phase`
2. On `qteActive = true`: records start timestamp, starts Framer Motion animation, adds document-level `keydown` listener for `' '` (spacebar)
3. On spacebar: calculates `pressTime = Date.now() - startTime`, calls `store.resolveQte(pressTime)`
4. On `qteActive = false` (timer expired): calls `store.expireQte()`
5. Shows result label (PERFECT / Good / Miss) for 600ms then hides

The timing bar itself:

```
For PRESS_WINDOW:
  - Background: dark bar, full width
  - Green zone: positioned absolutely at windowStartPct to windowEndPct
  - Perfect zone: brighter sub-strip in center
  - Indicator: 3px wide white line, Framer Motion `x` animated from 0% to 100% over durationMs

For DODGE_WINDOW:
  - Enemy icon slides from right to center (toward witch sprite position)
  - Dodge zone highlighted near the end of travel
  - Player sprite shows anticipation animation as icon nears
```

### BattleHUD.tsx

Two stat blocks (player left, enemy right) each showing:
- Name (shadcn `Badge` with character color)
- HP: shadcn `Progress` component, value = `(hp/maxHp) * 100`
  - Color changes: green > 50%, yellow 25-50%, red < 25% (via Tailwind class logic)
- MP: shadcn `Progress` (blue), player only

Turn order row (center-bottom of HUD area):
- Small colored squares or icons showing next 4 actors
- Player = witch purple, Enemy = red
- Current actor has a bright outline

### BattleLog.tsx

A fixed strip at the top of the screen. Shows the last 3 log entries. New entries slide in from the right using Framer Motion `AnimatePresence`. Color-coded by type:
- `action`: white
- `qte`: gold (PERFECT) / green (Good) / grey (Miss)
- `damage`: red (enemy taking damage) / orange (player taking damage)
- `system`: muted/grey

### DamageNumber.tsx

Reads `damageEvents` from the store. For each event:
- Renders an absolutely positioned div near the target sprite
- Framer Motion animates: float upward 60px + fade out over 800ms
- Color: red for damage, green for heal, gold for critical
- Font: pixel font (`font-pixel`)
- After animation completes: calls `store._clearDamageEvent(id)`

---

## 11. Enemy SVG Design

**File component:** `EnemySprite.tsx` (inline SVG, no external file)

The skeleton is constructed from primitive SVG shapes. Target: recognizable, stylized, approximately 120×160px viewport.

### SVG Structure

```
<svg viewBox="0 0 120 180" ...>
  <!-- Skull -->
  <ellipse cx="60" cy="30" rx="22" ry="24" />    // cranium
  <rect x="45" y="44" width="30" height="14" />   // jaw
  <ellipse cx="52" cy="26" rx="7" ry="8" />       // left eye socket (dark fill)
  <ellipse cx="68" cy="26" rx="7" ry="8" />       // right eye socket
  <ellipse cx="52" cy="27" rx="3" ry="3.5" />     // left pupil (glowing red/orange)
  <ellipse cx="68" cy="27" rx="3" ry="3.5" />     // right pupil

  <!-- Neck -->
  <rect x="56" y="58" width="8" height="10" />

  <!-- Ribcage -->
  <rect x="42" y="68" width="36" height="40" rx="4" />  // torso center
  // 3 pairs of ribs as curved paths

  <!-- Pelvis -->
  <ellipse cx="60" cy="118" rx="18" ry="10" />

  <!-- Left arm (shoulder → elbow → hand) -->
  <line x1="42" y1="74" x2="22" y2="96" />        // upper arm
  <line x1="22" y1="96" x2="18" y2="118" />        // forearm
  // 4 finger lines from hand

  <!-- Right arm (mirror) -->

  <!-- Left leg (hip → knee → foot) -->
  <line x1="52" y1="118" x2="46" y2="148" />
  <line x1="46" y1="148" x2="44" y2="170" />
  // foot bones

  <!-- Right leg (mirror) -->
</svg>
```

Color scheme: off-white bone (`#d4c9a8`), dark eye sockets (`#1a1a1a`), glowing red pupils (`#ff3333` with slight blur filter).

### Framer Motion Variants

```typescript
const skeletonVariants = {
  idle: {
    y: [0, -6, 0],
    transition: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
  },
  attack: {
    x: [0, -60, 0],
    transition: { duration: 0.5, times: [0, 0.4, 1], ease: ['easeIn', 'easeOut'] }
  },
  hit: {
    x: [0, 12, -8, 0],
    filter: ['none', 'brightness(0) sepia(1) saturate(5) hue-rotate(0deg)', 'none'],
    transition: { duration: 0.35 }
  },
  death: {
    y: [0, 40],
    opacity: [1, 0],
    rotate: [0, 30],
    transition: { duration: 0.8, ease: 'easeIn' }
  }
}
```

---

## 12. Screen Layout

### Base Layout (all phases)

```
┌─────────────────────────────────────────────────────────────────┐
│  BattleLog ─────────────────────────────────────────────────── │ height ~80px
│  "Witch attacks! PERFECT! — 52 damage"                          │ fixed top, z-30
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ WITCH          HP [████████░░] 80/120   MP [███░░] 40/80 │   │ BattleHUD z-30
│  │ SKELETON       HP [████░░░░░░] 40/100                    │   │
│  │ Turn Order: [W]──[S]──[W]──[S]──[W]                     │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
│                                  [SKELETON SVG]                  │
│                                  bottom-right, ~40% up from floor│
│  [WITCH PNG]                                                     │
│  bottom-left, ~30% up                                            │
│                                                                  │
│  ─── DesertBackground.png (object-cover, full bleed) ──────── │
│                                                                  │
├─────────────────────────────────────────────────────────────────┤
│  [  Attack  ]  [  Magic  ]  [  Guard  ]  [  Flee  ]             │ ActionMenu
│  (shadcn Button × 4)              shown only in PLAYER_TURN     │ height ~80px
└─────────────────────────────────────────────────────────────────┘
```

### QTE Overlay (ACTION_COMMAND phase)

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│              ┌───────────────────────────────────┐              │
│              │     PRESS SPACEBAR TO ATTACK       │              │
│              │                                    │              │
│              │  |──────────[■■■]─────────────|    │              │
│              │             ↑ indicator →           │              │
│              │                                    │              │
│              │         [ PERFECT! ]               │ ← result    │
│              └───────────────────────────────────┘              │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### QTE Overlay (DEFENSE_COMMAND phase)

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│           Skeleton ──────────────────────► ⚡ [WITCH]           │
│                              ↑ dodge zone                       │
│                                                                  │
│                      PRESS SPACEBAR TO DODGE                    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Victory / Defeat (BattleResult, z-60, full-screen overlay)

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│                      ✦ VICTORY ✦                                │ (or DEFEAT)
│                                                                  │
│               Skeleton was defeated!                            │
│                                                                  │
│           HP Remaining: 80 / 120                                │
│           MP Remaining: 60 / 80                                 │
│                                                                  │
│                   [ Continue ]                                  │ (shadcn Button)
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 13. Damage Formula

### Attack Damage

```
raw_damage = floor(attacker.atk × action.baseDamageMultiplier × qte_multiplier)
             − (action.type === 'magic' ? 0 : defender.def)
             + randint(−1, 1)

final_damage = max(1, raw_damage)
```

| QTE Result | Attack Multiplier |
|---|---|
| PERFECT | 1.5× |
| GOOD | 1.2× |
| MISS | 0.8× |
| SKIPPED | 1.0× |

### Incoming Damage (Defense QTE)

```
raw_incoming = floor(enemy.atk × action.baseDamageMultiplier)
               − player.def
               + randint(−1, 1)

dodge_modified = floor(raw_incoming × dodge_multiplier)
guard_modified = playerIsGuarding ? floor(dodge_modified × 0.5) : dodge_modified

final_incoming = max(0, guard_modified)   // PERFECT parry can reach 0
```

| Dodge QTE Result | Damage Multiplier |
|---|---|
| PERFECT | 0.0× (full parry) |
| GOOD | 0.25× |
| MISS | 1.0× |

### Sample Round (no guard)

- Witch attacks with Magic (ATK=18, multiplier=1.6): PERFECT → `floor(18 × 1.6 × 1.5)` = **43 damage** to Skeleton (ignores DEF)
- Skeleton Power Attack (ATK=14, multiplier=1.8): Player MISSES dodge → `floor(14 × 1.8 × 1.0) - 8` = **17 damage** to Witch

---

## 14. Turn Order System

### Speed-Based ATB (Active Turn Ordering)

```typescript
// Each combatant has a "tick" accumulator
// Per simulated round, each gains their SPD value
// When ticks >= ACTION_THRESHOLD (100), they act and reset

function getTurnOrder(player, enemy, lookahead = 6) {
  let pTicks = 0, eTicks = 0
  const queue: Array<'player' | 'enemy'> = []

  while (queue.length < lookahead) {
    pTicks += player.spd
    eTicks += enemy.spd

    if (pTicks >= 100 && eTicks >= 100) {
      // Both ready same tick: higher speed goes first
      // Tie: player goes first (player-friendly)
      if (player.spd >= enemy.spd) {
        queue.push('player', 'enemy')
      } else {
        queue.push('enemy', 'player')
      }
      pTicks -= 100; eTicks -= 100
    } else if (pTicks >= 100) {
      queue.push('player')
      pTicks -= 100
    } else if (eTicks >= 100) {
      queue.push('enemy')
      eTicks -= 100
    }
  }

  return queue
}
```

Witch (spd=8) vs. Skeleton (spd=5) produces the pattern:
```
[W, E, W, W, E, W, ...]  // witch acts more frequently
```

### HUD Display

Turn order shown as a horizontal row of 4 icons. Current actor is highlighted. After each action, the first icon is removed and a new one is appended.

---

## 15. Enemy AI

### Decision Logic

```typescript
function runEnemyAI(enemy: BattleEnemy, player: BattleCharacter): EnemyAction {
  const hpPercent = enemy.hp / enemy.maxHp
  const weights = hpPercent > 0.5 ? enemy.aiWeights.highHp : enemy.aiWeights.lowHp

  // Build weighted random table
  let total = 0
  const table: Array<{ action: EnemyAction, threshold: number }> = []

  for (const action of enemy.actions) {
    total += weights[action.id] ?? 0
    table.push({ action, threshold: total })
  }

  const roll = Math.random() * total

  return table.find(entry => roll <= entry.threshold)?.action ?? enemy.actions[0]
}
```

### Skeleton Behavior Patterns

**Phase 1 (HP > 50%)**
- 70%: Bone Strike (basic attack, predictable dodge window)
- 15%: Death Rattle (power attack, faster and hits harder)
- 15%: Brace (defend — no damage, but blocks one attack for 50% reduction)

**Phase 2 (HP ≤ 50%)**
- 35%: Bone Strike
- 45%: Death Rattle (more aggressive as health drops)
- 20%: Brace (slightly more defensive when desperate)

When skeleton uses Brace: add a `DEFENDING` status effect that reduces next damage by 50%. Clear it on the following turn regardless.

---

## 16. Animation System

### Framer Motion Variant Strategy

Each sprite component (`CharacterSprite`, `EnemySprite`) uses `useAnimate` from Framer Motion, driven by the `phase` value from the store.

```typescript
// CharacterSprite.tsx (simplified)
const phase = useBattleStore(s => s.phase)

const spriteVariants = {
  idle:    { x: 0, filter: 'none' },
  attack:  { x: [0, 80, 0],  transition: { duration: 0.55 } },
  hit:     { x: [0, -15, 5, 0], filter: ['none', 'brightness(3) saturate(0)', 'none'],
              transition: { duration: 0.3 } },
  guard:   { y: [0, -4, 0], transition: { repeat: Infinity, duration: 0.8 } },
  victory: { y: [0, -20, 0], transition: { repeat: Infinity, duration: 1.2 } },
  defeat:  { opacity: 0, y: 40, transition: { duration: 0.8 } },
}

const animateState = {
  PLAYER_ANIM:       'attack',
  DEFENSE_COMMAND:   'idle',
  ENEMY_ANIM:        phase === 'ENEMY_ANIM' ? 'hit' : 'idle',  // simplified
  VICTORY:           'victory',
  DEFEAT:            'defeat',
  default:           'idle',
}
```

### CSS Animations (non-Framer Motion)

- HP bar drain on damage: shadcn `Progress` transitions via CSS `transition: width 0.6s ease-out`
- Log entry slide-in: Framer Motion `AnimatePresence` with `initial={{ x: 30, opacity: 0 }}`
- QTE result flash: Framer Motion scale pulse `scale: [1, 1.3, 1]`
- Screen intro: `BattleScene` fades in from black using Framer Motion `initial={{ opacity: 0 }}`

### Animation Timing Contract

Components must NOT use `setTimeout` for phase transitions — that is the store's responsibility. Components only play animations in response to the current phase and let the store manage what comes next. This prevents animation-timing coupling.

---

## 17. Implementation Order

Each step is a discrete, independently testable unit.

### Step 1 — Install Dependencies
```bash
pnpm add framer-motion zustand
```
Verify: both appear in `package.json`. Run `pnpm typecheck` — should pass.

### Step 2 — Type System
Create `src/systems/battle/types.ts` with all interfaces from Section 4.
No imports. Pure types. Verify: `pnpm typecheck`.

### Step 3 — Battle Engine (Pure Logic)
Create `src/systems/battle/battleEngine.ts`.
Functions: `calculateDamage`, `calculateIncomingDamage`, `getTurnOrder`, `runEnemyAI`, `canAffordAction`, `formatDamageLog`.
No React, no Zustand, no side effects.
Verify: Import in a scratch file and call each function with mock data.

### Step 4 — Action Commands
Create `src/systems/battle/actionCommands.ts`.
Export `ACTION_COMMANDS`, `gradeQte`, `ATTACK_QTE_BONUSES`, `DODGE_QTE_BONUSES`.
Verify: Unit test `gradeQte` with a few input scenarios mentally.

### Step 5 — Data Files
Create `src/data/characters/witch.ts` (WITCH + WITCH_ACTIONS).
Create `src/data/enemies/skeleton.ts` (SKELETON).
Verify: `pnpm typecheck`.

### Step 6 — Zustand Store
Create `src/systems/battle/store.ts`.
Implement: `startBattle`, `selectAction`, `resolveQte`, `expireQte`, `_setPhase`, `_applyDamage`, `_advanceTurn`, `_addLog`.
Verify: `pnpm typecheck`. No runtime test yet.

### Step 7 — battle.astro Page
Create `src/pages/battle.astro`.
Mount an empty `<div>` with `id="battle-root"`.
Add a React island `<BattleScene client:load />`.
`BattleScene.tsx` is a stub that renders "Battle Scene" text.
Verify: `pnpm dev`, navigate to `/battle`, see stub text.

### Step 8 — BattleBackground
Replace stub with `BattleBackground.tsx`.
Full-bleed `DesertBackground.png` via CSS `background-image` or `<img>` with `object-cover`.
Verify: `/battle` shows desert background.

### Step 9 — EnemySprite
Build the SVG skeleton in `EnemySprite.tsx` (no animations yet, just the static SVG).
Position it on the right side of the battle scene.
Verify: `/battle` shows background + skeleton.

### Step 10 — CharacterSprite
Build `CharacterSprite.tsx` with `WitchIdle.png`.
Position on the left side.
Verify: `/battle` shows background + witch + skeleton facing each other.

### Step 11 — BattleHUD
Build `BattleHUD.tsx` with shadcn `Progress` for HP/MP, hardcoded to mock values.
Connect to store slices (`player.hp`, `enemy.hp`).
Verify: HUD shows on screen with correct values after `startBattle`.

### Step 12 — Call startBattle
In `BattleScene.tsx`, call `startBattle(WITCH, SKELETON)` in a `useEffect([])`.
Verify: Store initializes, HUD shows real values, phase = PLAYER_TURN (after INTRO).

### Step 13 — ActionMenu
Build `ActionMenu.tsx` with 4 buttons.
Connect to `selectAction`.
Test: Click "Attack", verify store phase changes to `ACTION_COMMAND`.

### Step 14 — ActionCommand (QTE)
Build `ActionCommand.tsx` with the timing bar.
Add spacebar listener.
Test full flow: attack → QTE appears → press spacebar → result shown → phase transitions to PLAYER_ANIM.

### Step 15 — Damage & Apply Effects
Verify `_applyDamage` correctly updates `enemy.hp` in the store.
Verify HP bar in `BattleHUD` updates after `APPLY_EFFECTS` phase.
Test: full attack cycle leaves enemy with reduced HP.

### Step 16 — Enemy Turn
Test the enemy AI path: after player attacks, `ENEMY_TURN` triggers, AI picks action, `DEFENSE_COMMAND` QTE appears, spacebar resolves it, player HP drains.
Verify full round completes and returns to `PLAYER_TURN`.

### Step 17 — Framer Motion Animations
Add motion variants to `EnemySprite` and `CharacterSprite`.
Wire them to phase transitions.
Verify: attack animations play during `PLAYER_ANIM` / `ENEMY_ANIM` phases.

### Step 18 — BattleLog
Build `BattleLog.tsx`, subscribe to `log` slice.
Verify log entries appear for each action, QTE result, and damage event.

### Step 19 — DamageNumbers
Build `DamageNumber.tsx`, subscribe to `damageEvents`.
Verify: floating numbers appear above each combatant on damage.

### Step 20 — BattleResult
Build `BattleResult.tsx`, renders for VICTORY and DEFEAT phases.
Verify: Fight to conclusion (cheat stats if needed). Win and lose screens appear.

### Step 21 — Turn Order HUD
Add turn order row to `BattleHUD`.
Verify: displays upcoming actor sequence, updates after each turn.

### Step 22 — Polish Pass
- QTE result flash labels (PERFECT! / Good! / Miss...)
- HP bar color changes (green/yellow/red)
- Guard action visual (brace pose on witch sprite)
- Screen transitions (intro fade-in from black)
- Confirm `/battle` works standalone and doesn't break `/`

---

## 18. Future Extensions (Post-Demo)

These are out of scope for the POC but the architecture supports them without major refactoring.

### Near-term (MVP)
- **Party system**: `BattleCharacter[]` instead of single player; action menu shows which party member acts; turn queue expanded
- **Multiple enemies**: `BattleEnemy[]`, target selection added to `BattleAction`
- **Status effects runtime**: implement `onTurnEnd` callbacks in `CHECK_STATUS` phase
- **Item system**: add `item` action type; `src/data/items/` with consumable definitions
- **Experience / leveling**: `onVictory` hook that awards XP and levels up the character

### Medium-term
- **More QTE types**: Button Mash (count keypresses in window), Hold-and-Release (charge meter)
- **Sound effects**: Web Audio API calls on QTE results, attacks, and damage
- **Battle entry transitions**: `battle.astro` receives `enemies` as URL params or session state; dialogue can trigger battles
- **Enemy animations beyond SVG**: sprite sheet support with CSS `animation-play-state` stepping
- **Combo system**: consecutive PERFECT results build a combo multiplier

### Long-term
- **Save state**: Zustand `persist` middleware to localStorage
- **Multiple biomes**: swap `BattleBackground` based on level data
- **Boss mechanics**: enemy actions with multi-phase patterns, scripted sequences
- **Accessibility**: keyboard-navigable ActionMenu, ARIA labels, reduced-motion support

---

*End of planning document. See implementation order (Section 17) for the build sequence.*
