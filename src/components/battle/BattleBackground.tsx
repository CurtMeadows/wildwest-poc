/**
 * BattleBackground — full-bleed DesertBackground.png, z-0 layer.
 */
export function BattleBackground() {
  return (
    <div className="absolute inset-0 z-0">
      <img
        src="/DesertBackground.png"
        alt=""
        className="h-full w-full object-cover"
        draggable={false}
      />
    </div>
  )
}
