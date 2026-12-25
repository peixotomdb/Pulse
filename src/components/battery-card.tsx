import { BatteryCharging, BatteryFull, BatteryLow, BatteryMedium, BatteryWarning } from 'lucide-react'
import { Card, CardTitle } from './card'
import { ProgressBar } from './progress-bar'
import type { Accent } from '../lib/accent'
import { formatMinutes } from '../lib/format'
import type { BatteryInfo } from '../lib/types'

type BatteryCardProps = {
  battery: BatteryInfo
  accent: Accent
}

function icon(battery: BatteryInfo) {
  const cls = 'h-2.5 w-2.5'
  if (battery.state === 'charging') return <BatteryCharging className={cls} />
  if (battery.percent <= 10) return <BatteryWarning className={cls} />
  if (battery.percent <= 35) return <BatteryLow className={cls} />
  if (battery.percent <= 70) return <BatteryMedium className={cls} />
  return <BatteryFull className={cls} />
}

function statusLine(battery: BatteryInfo): string {
  const time = battery.minutes_remaining !== null ? formatMinutes(battery.minutes_remaining) : null
  switch (battery.state) {
    case 'charging':
      return time ? `${time} to full` : 'Charging'
    case 'discharging':
      return time ? `${time} left` : 'On battery'
    case 'full':
      return 'Charged'
    case 'paused':
      return 'Paused'
    case 'empty':
      return 'Empty'
    default:
      return 'Unknown'
  }
}

/** Charge, state, time estimate, health and cycle count. Rendered only on machines with a battery. */
export function BatteryCard({ battery, accent }: BatteryCardProps) {
  const low = battery.state === 'discharging' && battery.percent <= 20
  const color = low ? '#fb7185' : accent.hex
  const health = Math.round(battery.health_percent)
  const detail = battery.cycle_count !== null ? `${health}% health · ${battery.cycle_count} cycles` : `${health}% health`

  return (
    <Card className="m-0 px-3 py-2.5" title={detail}>
      <CardTitle icon={icon(battery)}>Battery</CardTitle>
      <p className="mt-1.5 text-2xl font-bold leading-none" style={{ color }}>{Math.round(battery.percent)}%</p>
      <p className="mt-0.5 truncate text-[10px] text-white/30">{statusLine(battery)}</p>
      <ProgressBar
        progress={battery.percent}
        className="mt-1.5 h-1 w-full"
        colorStyle={{ background: color, boxShadow: `0 0 6px ${color}55` }}
      />
    </Card>
  )
}
