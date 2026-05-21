/**
 * CharacterSprite — sprite-sheet animation for Mauve (WitchIdle.png).
 *
 * Sheet: 192×48 px, 4 frames (48×48 each), displayed at 4× scale (192×192).
 * Uses CSS background-position to show one frame at a time — the reliable
 * way to do sprite sheets without overflow/transform clipping issues.
 * Framer Motion wraps the div for positional variants (float, lunge, shake, death).
 */
import { useEffect, useRef, useState } from "react"
import { motion } from "framer-motion"
import { useBattleStore } from "@/systems/battle/store"
import type { BattlePhase } from "@/systems/battle/types"

// ── Sheet constants ─────────────────────────────────────────────────────────
const FRAME_W  = 48   // px per frame (source)
const FRAME_H  = 48   // px per frame (source)
const FRAMES   = 4
const SCALE    = 4

const DISP_W       = FRAME_W * SCALE          // 192 — displayed frame width
const DISP_H       = FRAME_H * SCALE          // 192 — displayed frame height
const SHEET_DISP_W = FRAMES * DISP_W          // 768 — full sheet width when scaled

// ms between frame advances per animation state
const FRAME_MS: Record<string, number> = {
  idle:   300,  // ~3 fps — slow breathing rhythm
  attack: 65,   // ~15 fps — energetic
  hit:    80,
  death:  220,
}

// ── Framer Motion positional variants ───────────────────────────────────────
const mauveVariants = {
  idle: {
    y: 0,
    x: 0,
    opacity: 1,
    rotate: 0,
  },
  attack: {
    x: [0, 38, 0],
    y: 0,
    transition: { duration: 0.5, times: [0, 0.38, 1] },
  },
  hit: {
    x: [0, -20, 10, 0],
    y: 0,
    transition: { duration: 0.4 },
  },
  death: {
    y: 28,
    opacity: 0,
    rotate: -28,
    transition: { duration: 0.8, ease: "easeIn" as const },
  },
}

function getVariant(phase: BattlePhase): keyof typeof mauveVariants {
  if (phase === "PLAYER_ANIM") return "attack"
  if (phase === "ENEMY_ANIM") return "hit"
  if (phase === "DEFEAT") return "death"
  return "idle"
}

// ── Component ────────────────────────────────────────────────────────────────
export function CharacterSprite() {
  const phase  = useBattleStore((s) => s.phase)
  const player = useBattleStore((s) => s.player)

  const [frameIndex, setFrameIndex] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const variant = getVariant(phase)

  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    const ms = FRAME_MS[variant] ?? 150
    intervalRef.current = setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % FRAMES)
    }, ms)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [variant])

  if (!player) return null

  // background-position selects the current frame column
  const bgX = -(frameIndex * DISP_W)

  return (
    <motion.div
      className="absolute z-10"
      style={{ bottom: "40%", left: "28%" }}
      variants={mauveVariants}
      animate={variant}
    >
      <div
        style={{
          width:  DISP_W,
          height: DISP_H,
          backgroundImage:    `url('/WitchIdle.png')`,
          backgroundRepeat:   "no-repeat",
          backgroundSize:     `${SHEET_DISP_W}px ${DISP_H}px`,
          backgroundPosition: `${bgX}px 0px`,
          imageRendering:     "pixelated",
        }}
        role="img"
        aria-label={player.name}
      />
    </motion.div>
  )
}
