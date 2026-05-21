/**
 * ActionMenu — 4 action buttons shown only during PLAYER_TURN phase.
 * Slides up from the bottom using AnimatePresence.
 * Keys: A / S / D / F trigger actions 0–3.
 */
import { useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useBattleStore } from "@/systems/battle/store"
import { MAUVE_ACTIONS } from "@/data/characters/mauve"
import type { BattleAction } from "@/systems/battle/types"

const KEY_MAP: Record<string, number> = { a: 0, s: 1, d: 2, f: 3 }

export function ActionMenu() {
  const phase = useBattleStore((s) => s.phase)
  const player = useBattleStore((s) => s.player)
  const selectAction = useBattleStore((s) => s.selectAction)

  const visible = phase === "PLAYER_TURN"

  function handleAction(action: BattleAction) {
    selectAction(action)
  }

  function canAfford(action: BattleAction): boolean {
    if (!player) return false
    return player.mp >= action.mpCost
  }

  useEffect(() => {
    if (!visible) return
    function onKeyDown(e: KeyboardEvent) {
      const idx = KEY_MAP[e.key.toLowerCase()]
      if (idx === undefined) return
      const action = MAUVE_ACTIONS[idx]
      if (action && canAfford(action)) handleAction(action)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [visible, player])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="absolute bottom-0 left-0 right-0 z-40"
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          style={{
            background: "rgba(10,8,6,0.90)",
            borderTop: "1px solid rgba(255,255,255,0.10)",
          }}
        >
          <div className="flex items-stretch gap-3 px-4 py-4">
            {MAUVE_ACTIONS.map((action, idx) => {
              const affordable = canAfford(action)
              const keyHint = ["A", "S", "D", "F"][idx]
              return (
                <button
                  key={action.id}
                  onClick={() => handleAction(action)}
                  disabled={!affordable}
                  title={action.description}
                  className="flex flex-1 flex-col items-center justify-center gap-1 rounded-xl px-4 py-4 font-pixel transition-all"
                  style={{
                    background: affordable
                      ? "rgba(255,255,255,0.10)"
                      : "rgba(255,255,255,0.03)",
                    border: affordable
                      ? "2px solid rgba(255,255,255,0.25)"
                      : "2px solid rgba(255,255,255,0.07)",
                    color: affordable ? "#ffffff" : "#4b5563",
                    cursor: affordable ? "pointer" : "not-allowed",
                    minHeight: 88,
                    fontSize: 22,
                    letterSpacing: "0.04em",
                    textShadow: affordable ? "0 0 12px rgba(255,255,255,0.4)" : "none",
                  }}
                  onMouseEnter={(e) => {
                    if (affordable) {
                      (e.currentTarget as HTMLButtonElement).style.background =
                        "rgba(255,255,255,0.18)"
                      ;(e.currentTarget as HTMLButtonElement).style.borderColor =
                        "rgba(255,255,255,0.45)"
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (affordable) {
                      (e.currentTarget as HTMLButtonElement).style.background =
                        "rgba(255,255,255,0.10)"
                      ;(e.currentTarget as HTMLButtonElement).style.borderColor =
                        "rgba(255,255,255,0.25)"
                    }
                  }}
                >
                  <span>{action.label}</span>
                  {action.mpCost > 0 && (
                    <span
                      style={{
                        fontSize: 15,
                        color: affordable ? "#93c5fd" : "#374151",
                        letterSpacing: "0.06em",
                      }}
                    >
                      {action.mpCost} MP
                    </span>
                  )}
                  <span
                    style={{
                      fontSize: 11,
                      color: affordable ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.12)",
                      letterSpacing: "0.1em",
                      marginTop: 4,
                    }}
                  >
                    [{keyHint}]
                  </span>
                </button>
              )
            })}
          </div>
          <p
            className="pb-3 text-center font-pixel text-white/40"
            style={{ fontSize: 13, letterSpacing: "0.08em" }}
          >
            Choose an action &nbsp;·&nbsp; A S D F
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
