/**
 * BattleScene — root battle component.
 *
 * Mounted by battle.astro via client:load.
 * Calls startBattle(WITCH, SKELETON) on mount and renders all sub-components
 * in the correct z-order.
 */
import { useEffect } from "react"
import { useBattleStore } from "@/systems/battle/store"
import { MAUVE } from "@/data/characters/mauve"
import { SKELETON } from "@/data/enemies/skeleton"
import { BattleBackground } from "./BattleBackground"
import { EnemySprite } from "./EnemySprite"
import { CharacterSprite } from "./CharacterSprite"
import { DamageNumber } from "./DamageNumber"
import { BattleHUD } from "./BattleHUD"
import { BattleLog } from "./BattleLog"
import { ActionMenu } from "./ActionMenu"
import { ActionCommand } from "./ActionCommand"
import { BattleResult } from "./BattleResult"

export function BattleScene() {
  const startBattle = useBattleStore((s) => s.startBattle)
  const damageEvents = useBattleStore((s) => s.damageEvents)

  useEffect(() => {
    startBattle(MAUVE, SKELETON)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // run once on mount

  return (
    <div className="relative h-svh w-svw overflow-hidden">
      {/* z-0  */ }
      <BattleBackground />

      {/* z-10 */}
      <EnemySprite />
      <CharacterSprite />

      {/* z-20 — one element per active damage event */}
      {damageEvents.map((ev) => (
        <DamageNumber key={ev.id} event={ev} />
      ))}

      {/* z-30 */}
      <BattleHUD />
      <BattleLog />

      {/* z-40 */}
      <ActionMenu />

      {/* z-50 */}
      <ActionCommand />

      {/* z-60 */}
      <BattleResult />
    </div>
  )
}
