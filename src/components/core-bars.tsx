import type { Accent } from '../lib/accent'
import { clampPercent } from '../lib/format'

type CoreBarsProps = {
  cores: number[]
  accent: Accent
}

/** One thin vertical bar per CPU core, in OS order. Hot cores glow. */
export function CoreBars({ cores, accent }: CoreBarsProps) {
  if (cores.length === 0) return null

  return (
    <div className="flex h-5 items-end gap-[3px]" role="img" aria-label={`${cores.length} cores`}>
      {cores.map((usage, index) => {
        const value = clampPercent(usage)
        return (
          <div key={index} className="h-full flex-1 overflow-hidden rounded-sm bg-white/[0.06]" title={`Core ${index + 1}: ${Math.round(value)}%`}>
            <div
              className="h-full w-full origin-bottom rounded-sm transition-transform duration-500"
              style={{
                background: accent.hex,
                opacity: 0.35 + (value / 100) * 0.65,
                transform: `scaleY(${Math.max(0.04, value / 100)})`,
                boxShadow: value > 80 ? `0 0 6px ${accent.glow}` : undefined,
              }}
            />
          </div>
        )
      })}
    </div>
  )
}
