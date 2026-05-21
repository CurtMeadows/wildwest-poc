/**
 * BattleLog — collapsible drawer anchored to the right side of the screen,
 * positioned below the enemy HP bar area.
 *
 * A small toggle tab is always visible. Clicking it slides the log open/closed.
 * Color-coded by entry type.
 */
import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useBattleStore } from "@/systems/battle/store"
import type { BattleLogEntry } from "@/systems/battle/types"

function entryColor(type: BattleLogEntry["type"]): string {
  switch (type) {
    case "action":  return "#f8f8f8"
    case "qte":     return "#fbbf24"
    case "damage":  return "#f87171"
    case "result":  return "#34d399"
    case "system":
    default:        return "#9ca3af"
  }
}

export function BattleLog() {
  const log = useBattleStore((s) => s.log)
  const phase = useBattleStore((s) => s.phase)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() === "l") setOpen((o) => !o)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  if (phase === "IDLE") return null

  const recent = log.slice(-6)

  return (
    <div
      className="absolute right-0 z-30 pointer-events-none"
      style={{ bottom: 176 }}
    >
      <div className="relative flex flex-col items-end pointer-events-auto">
        {/* ── Toggle tab ───────────────────────────────────────────── */}
        <button
          onClick={() => setOpen((o) => !o)}
          style={{
            background: "rgba(0,0,0,0.75)",
            border: "1px solid rgba(255,255,255,0.15)",
            borderRight: "none",
            borderRadius: "6px 0 0 6px",
            padding: "6px 10px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 6,
            marginBottom: open ? 0 : undefined,
          }}
        >
          <span
            className="font-pixel text-white/50"
            style={{ fontSize: 11, letterSpacing: "0.1em" }}
          >
            LOG [L]
          </span>
          <span style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", lineHeight: 1 }}>
            {open ? "▶" : "◀"}
          </span>
        </button>

        {/* ── Drawer ───────────────────────────────────────────────── */}
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 260, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{
                overflow: "hidden",
                background: "rgba(0,0,0,0.80)",
                border: "1px solid rgba(255,255,255,0.10)",
                borderRight: "none",
                borderRadius: "6px 0 0 6px",
                minHeight: 40,
              }}
            >
              <div style={{ padding: "10px 14px", width: 260 }}>
                <AnimatePresence initial={false}>
                  {recent.map((entry) => (
                    <motion.div
                      key={entry.id}
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="font-pixel leading-6"
                      style={{ color: entryColor(entry.type), fontSize: 14 }}
                    >
                      {entry.text}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
