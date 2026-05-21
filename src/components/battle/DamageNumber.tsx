/**
 * DamageNumber — floating animated damage number for a single DamageEvent.
 * Floats upward and fades out over ~800ms, then calls _clearDamageEvent.
 */
import { motion } from "framer-motion"
import { useBattleStore } from "@/systems/battle/store"
import type { DamageEvent } from "@/systems/battle/types"

interface Props {
  event: DamageEvent
}

function damageColor(event: DamageEvent): string {
  if (event.damageType === "heal") return "#34d399"
  if (event.isCritical) return "#fbbf24"
  if (event.target === "enemy") return "#f87171"
  return "#fb923c" // orange for player taking damage
}

// Approximate sprite center positions
const POSITIONS = {
  enemy: { right: "28%", top: "22%" },
  player: { left: "30%", top: "22%" },
}

export function DamageNumber({ event }: Props) {
  const clearDamageEvent = useBattleStore((s) => s._clearDamageEvent)
  const pos = POSITIONS[event.target]
  const color = damageColor(event)
  const prefix = event.damageType === "heal" ? "+" : ""
  const fontSize = event.isCritical ? "2rem" : "1.5rem"

  return (
    <motion.div
      className="absolute z-20 font-pixel font-bold pointer-events-none select-none"
      style={{
        ...pos,
        color,
        fontSize,
        textShadow: "0 2px 4px rgba(0,0,0,0.8)",
        lineHeight: 1,
      }}
      initial={{ y: 0, opacity: 1, scale: event.isCritical ? 1.4 : 1 }}
      animate={{ y: -64, opacity: 0, scale: 1 }}
      transition={{ duration: 0.85, ease: "easeOut" }}
      onAnimationComplete={() => clearDamageEvent(event.id)}
    >
      {prefix}
      {event.amount}
    </motion.div>
  )
}
