import { ChevronDown, ListOrdered } from 'lucide-react'
import { Card, CardTitle } from './card'
import type { Accent } from '../lib/accent'
import { formatMegabytes } from '../lib/format'
import type { ProcessInfo } from '../lib/types'

export type ProcessSort = 'cpu' | 'memory'

type ProcessListProps = {
  byCpu: ProcessInfo[]
  byMemory: ProcessInfo[]
  sort: ProcessSort
  onSortChange: (sort: ProcessSort) => void
  open: boolean
  onToggle: () => void
  accent: Accent
}

/** Top 5 processes by CPU or memory. Collapsible, because it is the tallest block. */
export function ProcessList({ byCpu, byMemory, sort, onSortChange, open, onToggle, accent }: ProcessListProps) {
  const rows = sort === 'cpu' ? byCpu : byMemory
  const max = Math.max(1, ...rows.map(p => (sort === 'cpu' ? p.cpu_percent : p.memory_mb)))

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between px-3 pb-1.5 pt-2.5">
        <button onClick={onToggle} aria-expanded={open} className="flex items-center gap-1.5 text-white/40 transition hover:text-white/70">
          <CardTitle icon={<ListOrdered className="h-2.5 w-2.5" />}>Top processes</CardTitle>
          <ChevronDown className={`h-3 w-3 transition-transform ${open ? '' : '-rotate-90'}`} />
        </button>
        {open && (
          <div className="flex gap-1">
            {(['cpu', 'memory'] as const).map(option => {
              const active = sort === option
              return (
                <button
                  key={option}
                  onClick={() => onSortChange(option)}
                  aria-pressed={active}
                  className="rounded-md px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.15em] transition"
                  style={active ? { color: accent.hex, background: `${accent.hex}1f` } : { color: 'rgba(255,255,255,0.3)' }}
                >
                  {option === 'cpu' ? 'CPU' : 'Mem'}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {open && (
        <ul className="px-3 pb-2.5">
          {rows.length === 0 && <li className="py-1 text-[11px] text-white/30">Collecting data…</li>}
          {rows.map(process => {
            const value = sort === 'cpu' ? process.cpu_percent : process.memory_mb
            const label = sort === 'cpu' ? `${value.toFixed(1)}%` : formatMegabytes(value)
            return (
              <li key={process.pid} className="py-[3px]">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-[11px] text-white/75" title={`${process.name} (pid ${process.pid})`}>{process.name}</span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-white/50">{label}</span>
                </div>
                <div className="mt-[3px] h-[3px] w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(value / max) * 100}%`, background: accent.hex, opacity: 0.7 }} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
