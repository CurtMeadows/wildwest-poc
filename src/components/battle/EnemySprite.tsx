/**
 * EnemySprite — inline SVG skeleton with Framer Motion phase-driven variants.
 *
 * Animation mapping:
 *   PLAYER_ANIM          → hit  (skeleton is struck)
 *   ENEMY_TURN | DEFENSE_COMMAND | ENEMY_ANIM → attack  (skeleton lunges)
 *   VICTORY              → death
 *   everything else      → idle  (looping float)
 */
import { motion } from "framer-motion"
import { useBattleStore } from "@/systems/battle/store"
import type { BattlePhase } from "@/systems/battle/types"

const skeletonVariants = {
  idle: {
    y: [0, -6, 0],
    x: 0,
    opacity: 1,
    rotate: 0,
    transition: { duration: 2.4, repeat: Infinity, ease: "easeInOut" as const },
  },
  attack: {
    x: [0, -55, 0],
    y: 0,
    transition: { duration: 0.5, times: [0, 0.38, 1] },
  },
  hit: {
    x: [0, 14, -10, 0],
    y: 0,
    transition: { duration: 0.35 },
  },
  death: {
    y: 50,
    opacity: 0,
    rotate: 28,
    transition: { duration: 0.8, ease: "easeIn" as const },
  },
}

function getVariant(phase: BattlePhase): keyof typeof skeletonVariants {
  if (phase === "PLAYER_ANIM") return "hit"
  if (
    phase === "ENEMY_TURN" ||
    phase === "DEFENSE_COMMAND" ||
    phase === "ENEMY_ANIM"
  )
    return "attack"
  if (phase === "VICTORY") return "death"
  return "idle"
}

export function EnemySprite() {
  const phase = useBattleStore((s) => s.phase)
  const enemy = useBattleStore((s) => s.enemy)

  if (!enemy) return null

  const variant = getVariant(phase)

  return (
    <motion.div
      className="absolute z-10"
      style={{
        bottom: "40%",
        right: "28%",
        width: 120,
        height: 180,
      }}
      variants={skeletonVariants}
      animate={variant}
    >
      {/* ── Inline SVG Skeleton ─────────────────────────────────────────── */}
      <svg
        viewBox="0 0 120 180"
        width="120"
        height="180"
        xmlns="http://www.w3.org/2000/svg"
        style={{ filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.6))" }}
      >
        <defs>
          <filter id="glow-eyes">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* ── Skull ─────────────────────────────────────────── */}
        <ellipse cx="60" cy="30" rx="22" ry="24" fill="#d4c9a8" />
        <rect x="45" y="44" width="30" height="14" rx="2" fill="#d4c9a8" />
        {/* Teeth */}
        <rect x="47" y="52" width="5" height="6" rx="1" fill="#bfb89c" />
        <rect x="54" y="52" width="5" height="6" rx="1" fill="#bfb89c" />
        <rect x="61" y="52" width="5" height="6" rx="1" fill="#bfb89c" />
        <rect x="68" y="52" width="5" height="6" rx="1" fill="#bfb89c" />
        {/* Eye sockets */}
        <ellipse cx="52" cy="27" rx="7" ry="8" fill="#1a1a1a" />
        <ellipse cx="68" cy="27" rx="7" ry="8" fill="#1a1a1a" />
        {/* Glowing pupils */}
        <ellipse
          cx="52"
          cy="28"
          rx="3"
          ry="3.5"
          fill="#ff3333"
          filter="url(#glow-eyes)"
        />
        <ellipse
          cx="68"
          cy="28"
          rx="3"
          ry="3.5"
          fill="#ff3333"
          filter="url(#glow-eyes)"
        />
        {/* Nose cavity */}
        <path d="M57 36 L60 40 L63 36" fill="none" stroke="#1a1a1a" strokeWidth="1.5" />

        {/* ── Neck ──────────────────────────────────────────── */}
        <rect x="56" y="58" width="8" height="10" rx="1" fill="#c8bc99" />

        {/* ── Ribcage ───────────────────────────────────────── */}
        <rect x="42" y="68" width="36" height="40" rx="4" fill="#c8bc99" />
        {/* Spine line */}
        <line x1="60" y1="68" x2="60" y2="108" stroke="#b0a580" strokeWidth="2" />
        {/* Ribs L+R */}
        <path d="M60 74 Q48 76 46 82" fill="none" stroke="#b0a580" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M60 74 Q72 76 74 82" fill="none" stroke="#b0a580" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M60 82 Q47 84 45 90" fill="none" stroke="#b0a580" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M60 82 Q73 84 75 90" fill="none" stroke="#b0a580" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M60 90 Q48 92 46 98" fill="none" stroke="#b0a580" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M60 90 Q72 92 74 98" fill="none" stroke="#b0a580" strokeWidth="1.5" strokeLinecap="round" />

        {/* ── Pelvis ────────────────────────────────────────── */}
        <ellipse cx="60" cy="118" rx="18" ry="10" fill="#c8bc99" />
        <line x1="60" y1="108" x2="60" y2="128" stroke="#b0a580" strokeWidth="2" />

        {/* ── Left Arm ─────────────────────────────────────── */}
        <line x1="42" y1="74" x2="24" y2="97" stroke="#c8bc99" strokeWidth="4" strokeLinecap="round" />
        <circle cx="24" cy="97" r="3" fill="#c8bc99" />
        <line x1="24" y1="97" x2="18" y2="118" stroke="#c8bc99" strokeWidth="3" strokeLinecap="round" />
        {/* Fingers */}
        <line x1="18" y1="118" x2="13" y2="124" stroke="#c8bc99" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="18" y1="118" x2="16" y2="125" stroke="#c8bc99" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="18" y1="118" x2="19" y2="126" stroke="#c8bc99" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="18" y1="118" x2="22" y2="124" stroke="#c8bc99" strokeWidth="1.5" strokeLinecap="round" />

        {/* ── Right Arm ────────────────────────────────────── */}
        <line x1="78" y1="74" x2="96" y2="97" stroke="#c8bc99" strokeWidth="4" strokeLinecap="round" />
        <circle cx="96" cy="97" r="3" fill="#c8bc99" />
        <line x1="96" y1="97" x2="102" y2="118" stroke="#c8bc99" strokeWidth="3" strokeLinecap="round" />
        {/* Fingers */}
        <line x1="102" y1="118" x2="107" y2="124" stroke="#c8bc99" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="102" y1="118" x2="104" y2="125" stroke="#c8bc99" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="102" y1="118" x2="101" y2="126" stroke="#c8bc99" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="102" y1="118" x2="98" y2="124" stroke="#c8bc99" strokeWidth="1.5" strokeLinecap="round" />

        {/* ── Left Leg ─────────────────────────────────────── */}
        <line x1="52" y1="128" x2="46" y2="152" stroke="#c8bc99" strokeWidth="4" strokeLinecap="round" />
        <circle cx="46" cy="152" r="3" fill="#c8bc99" />
        <line x1="46" y1="152" x2="44" y2="172" stroke="#c8bc99" strokeWidth="3" strokeLinecap="round" />
        {/* Foot */}
        <line x1="44" y1="172" x2="36" y2="176" stroke="#c8bc99" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="44" y1="172" x2="44" y2="177" stroke="#c8bc99" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="44" y1="172" x2="50" y2="176" stroke="#c8bc99" strokeWidth="2.5" strokeLinecap="round" />

        {/* ── Right Leg ────────────────────────────────────── */}
        <line x1="68" y1="128" x2="74" y2="152" stroke="#c8bc99" strokeWidth="4" strokeLinecap="round" />
        <circle cx="74" cy="152" r="3" fill="#c8bc99" />
        <line x1="74" y1="152" x2="76" y2="172" stroke="#c8bc99" strokeWidth="3" strokeLinecap="round" />
        {/* Foot */}
        <line x1="76" y1="172" x2="68" y2="176" stroke="#c8bc99" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="76" y1="172" x2="76" y2="177" stroke="#c8bc99" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="76" y1="172" x2="82" y2="176" stroke="#c8bc99" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </motion.div>
  )
}
