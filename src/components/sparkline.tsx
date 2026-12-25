import { useId, useMemo } from 'react'

export type SparklineSeries = {
  values: number[]
  stroke: string
  strokeWidth?: number
  opacity?: number
  /** Fill the area under the line with a vertical gradient of `stroke`. */
  area?: boolean
  glow?: string
}

type SparklineProps = {
  series: SparklineSeries[]
  height: number
  /** Fixed top of the scale (for percentages). Omit to scale to the max value across all series. */
  max?: number
  /** Shown until at least two samples exist. */
  placeholder?: string
}

const WIDTH = 320

function linePath(values: number[], max: number, height: number): string {
  const inset = 2
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * WIDTH
      const y = height - (v / max) * (height - inset)
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}

/** Lightweight SVG line chart. Everything is derived from `series`, nothing is animated beyond CSS. */
export function Sparkline({ series, height, max, placeholder = 'Collecting data…' }: SparklineProps) {
  const gradientId = useId()

  const scaleMax = useMemo(() => {
    if (max) return max
    const peak = Math.max(...series.flatMap(s => s.values))
    return Math.max(1, peak)
  }, [series, max])

  const ready = series.some(s => s.values.length >= 2)
  if (!ready) {
    return (
      <div className="flex items-center" style={{ height }}>
        <p className="text-[11px] text-white/30">{placeholder}</p>
      </div>
    )
  }

  return (
    <svg width="100%" height={height} viewBox={`0 0 ${WIDTH} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        {series.map((s, i) =>
          s.area ? (
            <linearGradient key={i} id={`${gradientId}-${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.stroke} stopOpacity="0.3" />
              <stop offset="100%" stopColor={s.stroke} stopOpacity="0.02" />
            </linearGradient>
          ) : null,
        )}
      </defs>
      {series.map((s, i) => {
        if (s.values.length < 2) return null
        const line = linePath(s.values, scaleMax, height)
        return (
          <g key={i} opacity={s.opacity ?? 1}>
            {s.area && <path d={`${line} L ${WIDTH} ${height} L 0 ${height} Z`} fill={`url(#${gradientId}-${i})`} />}
            <path
              d={line}
              stroke={s.stroke}
              strokeWidth={s.strokeWidth ?? 1.5}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={s.glow ? { filter: `drop-shadow(0 0 3px ${s.glow})` } : undefined}
            />
          </g>
        )
      })}
    </svg>
  )
}
