/**
 * BattleHUD — player and enemy stat bars + turn-order strip.
 * Positioned at the top of the screen, z-30.
 * Hidden during IDLE and INTRO phases.
 */
import { useBattleStore } from "@/systems/battle/store"

/** A compact health/MP bar using inline styles for dynamic coloring. */
function StatBar({
  value,
  max,
  color,
}: {
  value: number
  max: number
  color: string
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div
      className="relative h-3 w-full overflow-hidden rounded-full"
      style={{ background: "rgba(255,255,255,0.15)" }}
    >
      <div
        className="absolute inset-y-0 left-0 rounded-full transition-all duration-300"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  )
}

function hpColor(pct: number): string {
  if (pct > 50) return "#22c55e"
  if (pct > 25) return "#eab308"
  return "#ef4444"
}

export function BattleHUD() {
  const phase = useBattleStore((s) => s.phase)
  const player = useBattleStore((s) => s.player)
  const enemy = useBattleStore((s) => s.enemy)
  const turnQueue = useBattleStore((s) => s.turnQueue)

  if (phase === "IDLE" || phase === "INTRO" || !player || !enemy) return null

  const playerHpPct = (player.hp / player.maxHp) * 100
  const enemyHpPct = (enemy.hp / enemy.maxHp) * 100
  const displayQueue = turnQueue.slice(0, 6)

  return (
    <div
      className="absolute top-0 left-0 right-0 z-30 px-4 pt-3"
      style={{ pointerEvents: "none" }}
    >
      <div
        className="flex items-start gap-4 rounded-xl p-3"
        style={{ background: "rgba(0,0,0,0.60)", border: "1px solid rgba(255,255,255,0.08)" }}
      >
        {/* ── Player Stats ────────────────────────────────── */}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span
              className="font-pixel font-bold text-violet-300"
              style={{ fontSize: 16, textShadow: "0 0 10px #a855f7", letterSpacing: "0.06em" }}
            >
              {player.name.toUpperCase()}
            </span>
            <span className="font-pixel text-white/70" style={{ fontSize: 14 }}>
              {player.hp}/{player.maxHp}
            </span>
          </div>
          <StatBar value={player.hp} max={player.maxHp} color={hpColor(playerHpPct)} />
          <div className="flex items-center justify-between gap-2">
            <span className="font-pixel text-blue-300" style={{ fontSize: 14 }}>MP</span>
            <span className="font-pixel text-white/70" style={{ fontSize: 14 }}>
              {player.mp}/{player.maxMp}
            </span>
          </div>
          <StatBar value={player.mp} max={player.maxMp} color="#3b82f6" />
        </div>

        {/* ── Turn Order ────────────────────────────────── */}
        <div className="flex flex-col items-center gap-2 px-2">
          <span className="font-pixel text-white/40" style={{ fontSize: 12, letterSpacing: "0.1em" }}>NEXT</span>
          <div className="flex items-center gap-2">
            {displayQueue.map((actor, i) => (
              <div
                key={i}
                className="rounded"
                style={{
                  width: 20,
                  height: 20,
                  backgroundColor: actor === "player" ? "#a855f7" : "#ef4444",
                  boxShadow:
                    i === 0
                      ? actor === "player"
                        ? "0 0 0 2px #fff, 0 0 8px #a855f7"
                        : "0 0 0 2px #fff, 0 0 8px #ef4444"
                      : "none",
                  opacity: i === 0 ? 1 : 0.55,
                }}
              />
            ))}
          </div>
        </div>

        {/* ── Enemy Stats ─────────────────────────────────── */}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span
              className="font-pixel font-bold text-red-400"
              style={{ fontSize: 16, textShadow: "0 0 10px #ef4444", letterSpacing: "0.06em" }}
            >
              {enemy.name.toUpperCase()}
            </span>
            <span className="font-pixel text-white/70" style={{ fontSize: 14 }}>
              {enemy.hp}/{enemy.maxHp}
            </span>
          </div>
          <StatBar value={enemy.hp} max={enemy.maxHp} color={hpColor(enemyHpPct)} />
        </div>
      </div>
    </div>
  )
}
