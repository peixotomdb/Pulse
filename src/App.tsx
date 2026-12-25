import { useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/tauri'
import { appWindow } from '@tauri-apps/api/window'
import { useHotkeys } from 'react-hotkeys-hook'
import {
  Activity, ArrowDownToLine, ArrowUpToLine, Cpu, Gauge, HardDrive,
  PowerOff, RefreshCw, Settings2, Thermometer, Wifi,
} from 'lucide-react'

import { Card, CardTitle } from './components/card'
import { LiveClock } from './components/live-clock'
import { ProgressBar } from './components/progress-bar'
import { RadialGauge } from './components/radial-gauge'
import { SettingsPanel } from './components/settings-panel'
import { Sparkline } from './components/sparkline'
import { UsageCard } from './components/usage-card'
import { usePersistedState } from './hooks/use-persisted-state'
import { useSystemStats } from './hooks/use-system-stats'
import { useWindowAutosize } from './hooks/use-window-autosize'
import { ACCENT_OPTIONS, isAccentKey } from './lib/accent'
import { clampPercent, formatRate, formatTemperature, percent, temperatureColor } from './lib/format'
import type { TemperatureUnit } from './lib/types'

const isTemperatureUnit = (v: unknown): v is TemperatureUnit => v === 'celsius' || v === 'fahrenheit'

/** Keyboard shortcuts, also listed in the README. */
const SHORTCUTS = {
  settings: 'mod+comma',
  refresh: 'mod+r',
  quit: 'mod+q',
  hide: 'escape',
  unit: 't',
} as const

export function App() {
  const containerRef = useRef<HTMLDivElement>(null)
  useWindowAutosize(containerRef)

  const { stats, error, isFetching, cpuHistory, networkHistory, refresh } = useSystemStats()
  const [unit, setUnit] = usePersistedState<TemperatureUnit>('temperature-unit', 'celsius', isTemperatureUnit)
  const [accentKey, setAccentKey] = usePersistedState('accent-color', 'violet', isAccentKey)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const accent = ACCENT_OPTIONS[accentKey]

  const quit = () => invoke('quit')
  const hide = () => appWindow.hide()
  const toggleUnit = () => setUnit(u => (u === 'celsius' ? 'fahrenheit' : 'celsius'))

  useHotkeys(SHORTCUTS.settings, () => setIsSettingsOpen(open => !open), { preventDefault: true })
  useHotkeys(SHORTCUTS.refresh, () => refresh(), { preventDefault: true })
  useHotkeys(SHORTCUTS.quit, quit, { preventDefault: true })
  useHotkeys(SHORTCUTS.hide, hide)
  useHotkeys(SHORTCUTS.unit, toggleUnit)

  const cpuPercent = stats ? Math.round(stats.cpu_percent) : 0
  const memoryPercent = stats ? percent(stats.memory_used_gb, stats.memory_total_gb) : 0
  const diskPercent = stats ? percent(stats.disk_used_gb, stats.disk_total_gb) : 0

  const temperature = stats?.temperature_c ?? null
  const tempColor = temperatureColor(temperature, accent.hex)
  const latestNetwork = networkHistory[networkHistory.length - 1]

  const gauges = [
    { label: 'CPU', value: cpuPercent, icon: <Cpu className="h-3 w-3" /> },
    { label: 'Memory', value: memoryPercent, icon: <Gauge className="h-3 w-3" /> },
    { label: 'Disk', value: diskPercent, icon: <HardDrive className="h-3 w-3" /> },
  ]

  return (
    <div ref={containerRef} className="m-2.5 w-[340px] font-sans text-white/90">
      {/* Header */}
      <div className="flex items-center justify-between px-3 pb-2.5 pt-1">
        <div className="flex items-center gap-2">
          <div className="relative flex h-5 w-5 items-center justify-center">
            <div className="absolute inset-0 rounded-full opacity-30 animate-pulse-soft" style={{ background: accent.hex, filter: 'blur(4px)' }} />
            <div className="relative h-2 w-2 rounded-full" style={{ background: accent.hex }} />
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">Pulse</span>
        </div>
        <div className="flex items-center gap-3">
          <LiveClock />
          {isFetching && <div className="h-1.5 w-1.5 rounded-full animate-pulse" style={{ background: accent.hex }} />}
          <button
            onClick={() => setIsSettingsOpen(open => !open)}
            aria-expanded={isSettingsOpen}
            className="flex items-center justify-center rounded-md p-1 text-white/40 transition hover:bg-white/10 hover:text-white/80"
            title="Settings (⌘,)"
          >
            <Settings2 className="h-3.5 w-3.5 stroke-[1.5px]" />
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mx-2 mb-2 rounded-md border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {isSettingsOpen && (
        <SettingsPanel
          accent={accent}
          accentKey={accentKey}
          onAccentChange={setAccentKey}
          unit={unit}
          onUnitChange={setUnit}
          isFetching={isFetching}
          onRefresh={refresh}
          onQuit={quit}
        />
      )}

      {/* CPU · Memory · Disk gauges */}
      <div className="mx-2 mb-2.5 grid grid-cols-3 gap-2">
        {gauges.map(({ label, value, icon }) => (
          <div
            key={label}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-white/8 bg-white/[0.04] py-3"
            style={{ boxShadow: value > 80 ? `inset 0 0 20px ${accent.glow}` : undefined }}
          >
            <RadialGauge value={value} stroke={accent.hex} glow={accent.glow} />
            <div className="text-center">
              <p className="text-base font-bold leading-none text-white">{stats ? `${value}%` : '—'}</p>
              <p className="mt-0.5 flex items-center justify-center gap-1 text-[9px] uppercase tracking-[0.2em] text-white/40">
                {icon}{label}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* CPU history */}
      <Card className="overflow-hidden">
        <CardTitle icon={<Cpu className="h-2.5 w-2.5" />} className="px-3 pb-1 pt-2.5" aside={<p className="font-mono text-[10px] text-white/30">last 40s</p>}>
          CPU History
        </CardTitle>
        <div className="px-2 pb-2">
          <Sparkline height={36} max={100} series={[{ values: cpuHistory, stroke: accent.hex, area: true, glow: accent.glow }]} />
        </div>
      </Card>

      {/* Load · Temperature */}
      <div className="mx-2 mb-2.5 grid grid-cols-2 gap-2">
        <Card className="m-0 px-3 py-2.5">
          <CardTitle icon={<Activity className="h-2.5 w-2.5" />}>Load avg</CardTitle>
          <p className="mt-1.5 text-2xl font-bold leading-none text-white">{stats ? stats.load_avg_one.toFixed(2) : '—'}</p>
          <p className="mt-0.5 text-[10px] text-white/30">1-minute</p>
        </Card>
        <Card className="m-0 px-3 py-2.5">
          <CardTitle
            icon={<Thermometer className="h-2.5 w-2.5" />}
            aside={temperature !== null && (
              <button onClick={toggleUnit} title="Toggle unit (T)" className="text-[9px] text-white/25 transition hover:text-white/60">
                {unit === 'celsius' ? '°C' : '°F'}
              </button>
            )}
          >
            Temp
          </CardTitle>
          <p className="mt-1.5 text-2xl font-bold leading-none" style={{ color: tempColor }}>
            {!stats ? '—' : temperature === null ? 'N/A' : formatTemperature(temperature, unit)}
          </p>
          {temperature !== null && (
            <ProgressBar
              progress={clampPercent(temperature)}
              className="mt-1.5 h-1 w-full"
              colorStyle={{ background: tempColor, boxShadow: `0 0 6px ${tempColor}55` }}
            />
          )}
        </Card>
      </div>

      <UsageCard icon={<Gauge className="h-2.5 w-2.5" />} label="Memory" usedGb={stats?.memory_used_gb} totalGb={stats?.memory_total_gb} percent={memoryPercent} accent={accent} />
      <UsageCard icon={<HardDrive className="h-2.5 w-2.5" />} label="Disk" usedGb={stats?.disk_used_gb} totalGb={stats?.disk_total_gb} percent={diskPercent} accent={accent} />

      {/* Network */}
      <Card className="overflow-hidden">
        <CardTitle icon={<Wifi className="h-2.5 w-2.5" />} className="px-3 pb-1.5 pt-2.5" aside={<p className="font-mono text-[10px] text-white/30">last 40s</p>}>
          Network
        </CardTitle>
        <div className="px-2">
          <Sparkline
            height={52}
            series={[
              { values: networkHistory.map(s => s.down), stroke: accent.hex, strokeWidth: 1.8, area: true, glow: accent.glow },
              { values: networkHistory.map(s => s.up), stroke: accent.muted, strokeWidth: 1.2, opacity: 0.6 },
            ]}
          />
        </div>
        <div className="grid grid-cols-2 divide-x divide-white/8 border-t border-white/8">
          <div className="flex items-center gap-2 px-3 py-2">
            <ArrowDownToLine className="h-3 w-3 text-white/30" />
            <div>
              <p className="text-[9px] uppercase tracking-[0.18em] text-white/30">Down</p>
              <p className="text-sm font-semibold" style={{ color: accent.hex }}>{formatRate(latestNetwork?.down ?? stats?.net_down_kbps)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-2">
            <ArrowUpToLine className="h-3 w-3 text-white/30" />
            <div>
              <p className="text-[9px] uppercase tracking-[0.18em] text-white/30">Up</p>
              <p className="text-sm font-semibold text-white/70">{formatRate(latestNetwork?.up ?? stats?.net_up_kbps)}</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Footer */}
      <div className="flex items-center justify-between px-3 pb-1.5 pt-0.5">
        <button onClick={quit} title="Quit (⌘Q)" className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] text-white/30 transition hover:bg-white/5 hover:text-white/60">
          <PowerOff className="h-3 w-3" />
          Quit
        </button>
        <button onClick={refresh} disabled={isFetching} title="Refresh (⌘R)" className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] text-white/30 transition hover:bg-white/5 hover:text-white/60 disabled:opacity-30">
          <RefreshCw className={`h-3 w-3 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>
    </div>
  )
}
