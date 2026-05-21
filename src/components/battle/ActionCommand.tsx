/**
 * ActionCommand — QTE timing bar overlay.
 *
 * Shown during ACTION_COMMAND (player attacks) and DEFENSE_COMMAND (player dodges).
 * Listens for spacebar and drives resolveQte / expireQte.
 *
 * Visual:
 *   - Horizontal bar, full-width within a centered card
 *   - Colored zone (green for PRESS, red for DODGE) at windowStart–windowEnd
 *   - Bright perfect sub-zone inside the zone
 *   - White indicator line sweeps left→right over durationMs (Framer Motion)
 *   - Result label fades in after press (PERFECT / Good / Miss)
 */
import { useEffect, useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useBattleStore } from "@/systems/battle/store"

const RESULT_DISPLAY_MS = 900

export function ActionCommand() {
  const phase = useBattleStore((s) => s.phase)
  const qteActive = useBattleStore((s) => s.qteActive)
  const qteConfig = useBattleStore((s) => s.qteConfig)
  const qteStartTime = useBattleStore((s) => s.qteStartTime)
  const qteResult = useBattleStore((s) => s.qteResult)
  const resolveQte = useBattleStore((s) => s.resolveQte)
  const expireQte = useBattleStore((s) => s.expireQte)

  // Local result label (auto-clears after RESULT_DISPLAY_MS)
  const [resultLabel, setResultLabel] = useState<string | null>(null)
  const resultTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ── Show result label when QTE resolves ─────────────────────────────────
  useEffect(() => {
    if (qteResult && !qteActive) {
      const labels: Record<string, string> = {
        PERFECT: "PERFECT!",
        GOOD: "Good!",
        MISS: "Miss...",
      }
      setResultLabel(labels[qteResult] ?? null)
      if (resultTimerRef.current) clearTimeout(resultTimerRef.current)
      resultTimerRef.current = setTimeout(() => setResultLabel(null), RESULT_DISPLAY_MS)
    }
    return () => {
      if (resultTimerRef.current) clearTimeout(resultTimerRef.current)
    }
  }, [qteResult, qteActive])

  // ── Spacebar listener ────────────────────────────────────────────────────
  useEffect(() => {
    if (!qteActive || !qteStartTime) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault()
        const pressTime = Date.now() - qteStartTime
        resolveQte(pressTime)
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [qteActive, qteStartTime, resolveQte])

  // ── Expiry timer ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!qteActive || !qteConfig || !qteStartTime) return

    const remaining = qteConfig.durationMs - (Date.now() - qteStartTime)
    if (remaining <= 0) {
      expireQte()
      return
    }
    const timer = setTimeout(expireQte, remaining)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qteActive]) // intentionally only re-runs when qteActive flips on

  // ── Visibility ────────────────────────────────────────────────────────────
  const visible =
    phase === "ACTION_COMMAND" ||
    phase === "DEFENSE_COMMAND" ||
    resultLabel !== null

  if (!visible || !qteConfig) return null

  const isPress = qteConfig.type === "PRESS_WINDOW"
  const isDodge = qteConfig.type === "DODGE_WINDOW"

  // Zone colors
  const zoneColor = isPress
    ? "rgba(34,197,94,0.30)"
    : "rgba(239,68,68,0.30)"
  const perfectColor = isPress
    ? "rgba(34,197,94,0.80)"
    : "rgba(239,68,68,0.80)"

  // Window zone position
  const windowLeftPct = qteConfig.windowStartPct * 100
  const windowWidthPct =
    (qteConfig.windowEndPct - qteConfig.windowStartPct) * 100

  // Perfect sub-zone position
  let perfectLeftPct: number
  let perfectWidthPct: number
  if (isDodge) {
    // Perfect zone is at the right end of the window
    perfectLeftPct =
      (qteConfig.windowEndPct - qteConfig.perfectZonePct) * 100
    perfectWidthPct = qteConfig.perfectZonePct * 100
  } else {
    // Perfect zone is centered in the window
    const windowCenter =
      (qteConfig.windowStartPct + qteConfig.windowEndPct) / 2
    const halfPerfect = qteConfig.perfectZonePct / 2
    perfectLeftPct = (windowCenter - halfPerfect) * 100
    perfectWidthPct = qteConfig.perfectZonePct * 100
  }

  // Result label color
  let labelColor = "#9ca3af"
  if (qteResult === "PERFECT") labelColor = "#fbbf24"
  else if (qteResult === "GOOD") labelColor = "#34d399"

  // Label for the prompt
  const promptLabel = isPress ? "ATTACK" : "DODGE"

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none"
    >
      <div
        className="flex w-full max-w-lg flex-col gap-3 rounded-2xl px-8 py-5"
        style={{
          background: "rgba(10,8,6,0.88)",
          border: "1px solid rgba(255,255,255,0.12)",
          pointerEvents: "auto",
        }}
      >
        {/* Prompt */}
        {qteActive && (
          <div className="flex items-center justify-center gap-3">
            <span
              className="font-pixel tracking-widest text-white/70"
              style={{ fontSize: 13 }}
            >
              {promptLabel}
            </span>
            <kbd
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(255,255,255,0.10)",
                border: "1px solid rgba(255,255,255,0.30)",
                borderBottom: "3px solid rgba(255,255,255,0.30)",
                borderRadius: 6,
                padding: "2px 18px",
                fontFamily: "inherit",
                fontSize: 14,
                color: "rgba(255,255,255,0.85)",
                letterSpacing: "0.08em",
                lineHeight: "1.6",
                userSelect: "none",
              }}
            >
              SPACE
            </kbd>
          </div>
        )}

        {/* ── Timing bar ─────────────────────────────────────────────────── */}
        <div
          className="relative h-7 w-full overflow-hidden rounded-full"
          style={{ background: "rgba(255,255,255,0.08)" }}
        >
          {/* Window zone */}
          <div
            className="absolute top-0 h-full rounded"
            style={{
              left: `${windowLeftPct}%`,
              width: `${windowWidthPct}%`,
              backgroundColor: zoneColor,
            }}
          />
          {/* Perfect sub-zone */}
          <div
            className="absolute top-0 h-full"
            style={{
              left: `${perfectLeftPct}%`,
              width: `${perfectWidthPct}%`,
              backgroundColor: perfectColor,
            }}
          />
          {/* Sweeping indicator — remounts on each new QTE via key */}
          {qteActive && (
            <motion.div
              key={qteStartTime ?? "indicator"}
              className="absolute top-0 z-10 h-full"
              style={{
                width: 3,
                background: "#ffffff",
                boxShadow: "0 0 6px #fff",
                borderRadius: 2,
              }}
              initial={{ left: "0%" }}
              animate={{ left: "calc(100% - 3px)" }}
              transition={{
                duration: qteConfig.durationMs / 1000,
                ease: "linear",
              }}
            />
          )}
        </div>

        {/* ── Result label ────────────────────────────────────────────────── */}
        <AnimatePresence>
          {resultLabel && (
            <motion.p
              key={resultLabel}
              className="text-center font-pixel text-xl font-bold"
              style={{ color: labelColor, textShadow: `0 0 16px ${labelColor}` }}
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              {resultLabel}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
