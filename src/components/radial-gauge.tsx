import { clampPercent } from '../lib/format'

type RadialGaugeProps = {
  /** 0 to 100 */
  value: number
  size?: number
  stroke: string
  glow: string
}

/** 270° arc gauge with the gap at the bottom. Fill starts bottom-left and grows clockwise. */
export function RadialGauge({ value, size = 56, stroke, glow }: RadialGaugeProps) {
  const r = (size - 8) / 2
  const c = size / 2
  const circumference = 2 * Math.PI * r
  const trackLength = circumference * 0.75
  const fillLength = (clampPercent(value) / 100) * trackLength
  const rotate = `rotate(135 ${c} ${c})`

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${Math.round(value)}%`}>
      <circle
        cx={c} cy={c} r={r}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="4"
        strokeDasharray={`${trackLength} ${circumference}`}
        strokeLinecap="round"
        transform={rotate}
      />
      <circle
        cx={c} cy={c} r={r}
        fill="none"
        stroke={stroke}
        strokeWidth="4"
        strokeDasharray={`${fillLength} ${circumference}`}
        strokeLinecap="round"
        transform={rotate}
        style={{ filter: `drop-shadow(0 0 4px ${glow})`, transition: 'stroke-dasharray 0.4s ease' }}
      />
    </svg>
  )
}
