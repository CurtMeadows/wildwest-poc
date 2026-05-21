/**
 * BattleResult — victory / defeat / fled end-screen overlay.
 * Covers the full viewport at z-60.
 */
import { motion, AnimatePresence } from "framer-motion"
import { useBattleStore } from "@/systems/battle/store"
import { MAUVE } from "@/data/characters/mauve"
import { SKELETON } from "@/data/enemies/skeleton"
import { Button } from "@/components/ui/button"

export function BattleResult() {
  const phase = useBattleStore((s) => s.phase)
  const player = useBattleStore((s) => s.player)
  const battleEndReason = useBattleStore((s) => s.battleEndReason)
  const startBattle = useBattleStore((s) => s.startBattle)
  const resetBattle = useBattleStore((s) => s.resetBattle)

  const isVisible = phase === "VICTORY" || phase === "DEFEAT"

  function handleRestart() {
    resetBattle()
    // Slight delay so state clears before starting fresh
    setTimeout(() => startBattle(MAUVE, SKELETON), 50)
  }

  const isVictory = battleEndReason === "victory"
  const isFled = battleEndReason === "fled"

  let headline = isVictory ? "VICTORY" : isFled ? "ESCAPED!" : "DEFEAT"
  let subtext = isVictory
    ? "Skeleton was defeated!"
    : isFled
      ? "You got away safely."
      : "You were defeated..."

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className="absolute inset-0 z-60 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          style={{ background: "rgba(0,0,0,0.78)" }}
        >
          <motion.div
            className="flex flex-col items-center gap-6 rounded-2xl px-12 py-10 text-center"
            style={{ background: "rgba(20,15,10,0.92)", border: "1px solid rgba(255,255,255,0.12)" }}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.15, duration: 0.4 }}
          >
            {/* Headline */}
            <h1
              className="font-pixel text-5xl tracking-widest"
              style={{
                color: isVictory ? "#fbbf24" : isFled ? "#34d399" : "#f87171",
                textShadow: "0 0 24px currentColor",
              }}
            >
              {headline}
            </h1>

            {/* Sub-text */}
            <p className="font-pixel text-lg text-white/80">{subtext}</p>

            {/* Stats */}
            {player && (
              <div className="text-sm text-white/60 space-y-1 font-pixel">
                <div>
                  HP: {player.hp} / {player.maxHp}
                </div>
                <div>
                  MP: {player.mp} / {player.maxMp}
                </div>
              </div>
            )}

            {/* Button */}
            <Button
              onClick={handleRestart}
              size="lg"
              className="mt-2 font-pixel text-base px-8"
              variant={isVictory || isFled ? "default" : "destructive"}
            >
              {isVictory || isFled ? "Play Again" : "Try Again"}
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
