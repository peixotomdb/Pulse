import { ReactNode } from 'react'
import { Card, CardTitle } from './card'
import { ProgressBar } from './progress-bar'
import type { Accent } from '../lib/accent'

type UsageCardProps = {
  icon: ReactNode
  label: string
  usedGb: number | undefined
  totalGb: number | undefined
  percent: number
  accent: Accent
}

/** Memory and disk block: title, "used / total GB", bar and percentage. */
export function UsageCard({ icon, label, usedGb, totalGb, percent, accent }: UsageCardProps) {
  const detail = usedGb !== undefined && totalGb !== undefined ? `${usedGb.toFixed(1)} / ${totalGb.toFixed(1)} GB` : '—'

  return (
    <Card className="px-3 py-2.5">
      <CardTitle icon={icon} aside={<p className="font-mono text-[10px] text-white/40">{detail}</p>}>
        {label}
      </CardTitle>
      <ProgressBar progress={percent} className="mt-2 h-1.5 w-full" colorClass={accent.bar} />
      <div className="mt-1.5 flex justify-between">
        <span className="text-[10px] text-white/30">Used</span>
        <span className="text-[10px] font-semibold" style={{ color: accent.hex }}>{percent}%</span>
      </div>
    </Card>
  )
}
