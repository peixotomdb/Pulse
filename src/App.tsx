import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { emit } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/tauri";
import { appWindow, LogicalSize } from "@tauri-apps/api/window";
import {
  Activity, ArrowDownToLine, ArrowUpToLine, Cpu, Gauge, HardDrive,
  Palette, PowerOff, RefreshCw, Settings2, Thermometer, Wifi,
} from "lucide-react";

import { ProgressBar } from "./components/progress-bar";

type SystemStats = {
  cpu_percent: number
  memory_used_gb: number
  memory_total_gb: number
  disk_used_gb: number
  disk_total_gb: number
  net_down_kbps: number
  net_up_kbps: number
  temperature_c: number | null
  load_avg_one: number
}

const ACCENT_OPTIONS = {
  violet: { bar: 'bg-violet-400', hex: '#a78bfa', muted: '#c4b5fd', glow: 'rgba(167,139,250,0.35)', ring: 'ring-violet-400' },
  sky:    { bar: 'bg-sky-400',    hex: '#38bdf8', muted: '#7dd3fc', glow: 'rgba(56,189,248,0.35)',  ring: 'ring-sky-400'    },
  emerald:{ bar: 'bg-emerald-400',hex: '#34d399', muted: '#6ee7b7', glow: 'rgba(52,211,153,0.35)',  ring: 'ring-emerald-400'},
  amber:  { bar: 'bg-amber-400',  hex: '#fbbf24', muted: '#fcd34d', glow: 'rgba(251,191,36,0.35)',  ring: 'ring-amber-400'  },
  rose:   { bar: 'bg-rose-400',   hex: '#fb7185', muted: '#fda4af', glow: 'rgba(251,113,133,0.35)', ring: 'ring-rose-400'   },
} as const

type AccentKey = keyof typeof ACCENT_OPTIONS

// Radial gauge SVG helper — 270° arc, gap at bottom, starts at bottom-left
function RadialGauge({ value, size = 56, stroke, glow }: { value: number; size?: number; stroke: string; glow: string }) {
  const r = (size - 8) / 2
  const cx = size / 2
  const cy = size / 2
  const circumference = 2 * Math.PI * r
  // 270° arc = 75% of circumference; gap (90°) sits at the bottom
  const trackLen = circumference * 0.75
  const fillLen = (Math.min(100, Math.max(0, value)) / 100) * trackLen

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {/* Track: 270° grey arc */}
      <circle
        cx={cx} cy={cy} r={r}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="4"
        strokeDasharray={`${trackLen} ${circumference}`}
        strokeLinecap="round"
        transform={`rotate(135 ${cx} ${cy})`}
      />
      {/* Filled arc */}
      <circle
        cx={cx} cy={cy} r={r}
        fill="none"
        stroke={stroke}
        strokeWidth="4"
        strokeDasharray={`${fillLen} ${circumference}`}
        strokeLinecap="round"
        transform={`rotate(135 ${cx} ${cy})`}
        style={{ filter: `drop-shadow(0 0 4px ${glow})`, transition: 'stroke-dasharray 0.4s ease' }}
      />
    </svg>
  )
}

// Clock component
function LiveClock() {
  const [time, setTime] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  const hh = time.getHours().toString().padStart(2, '0')
  const mm = time.getMinutes().toString().padStart(2, '0')
  const ss = time.getSeconds().toString().padStart(2, '0')
  return (
    <div className="flex items-baseline gap-0.5 font-mono text-white/60 text-[11px] tabular-nums">
      <span>{hh}:{mm}</span>
      <span className="text-[9px] text-white/30">:{ss}</span>
    </div>
  )
}

export function App() {
  const [stats, setStats] = useState<SystemStats | null>(null)
  const [isFetching, setIsFetching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [contentSize, setContentSize] = useState({ width: 0, height: 0 })
  const containerRef = useRef<HTMLDivElement>(null)
  const lastWindowSize = useRef({ width: 0, height: 0 })
  const [temperatureUnit, setTemperatureUnit] = useState<'celsius' | 'fahrenheit'>('celsius')
  const [accentColor, setAccentColor] = useState<AccentKey>('violet')
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [networkHistory, setNetworkHistory] = useState<Array<{ down: number; up: number }>>([])
  const [cpuHistory, setCpuHistory] = useState<number[]>([])

  const accent = ACCENT_OPTIONS[accentColor]

  const fetchStats = useCallback(async () => {
    setIsFetching(true)
    try {
      const response = await invoke<SystemStats>('get_system_stats')
      setStats(response)
      setError(null)
    } catch (err) {
      console.error(err)
      setError('Unable to read system metrics.')
    } finally {
      setIsFetching(false)
    }
  }, [])

  useEffect(() => {
    if (!containerRef.current) return
    const observer = new ResizeObserver(entries => {
      const entry = entries[0]
      const target = entry.target as HTMLElement
      const rect = target.getBoundingClientRect()
      const styles = window.getComputedStyle(target)
      const marginX = parseFloat(styles.marginLeft) + parseFloat(styles.marginRight)
      const marginY = parseFloat(styles.marginTop) + parseFloat(styles.marginBottom)
      setContentSize({ width: rect.width + marginX, height: rect.height + marginY })
    })
    observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!contentSize.width || !contentSize.height) return
    const width = Math.ceil(contentSize.width)
    const height = Math.ceil(contentSize.height)
    const prevWidth = lastWindowSize.current.width
    const prevHeight = lastWindowSize.current.height
    if (Math.abs(width - prevWidth) < 1 && Math.abs(height - prevHeight) < 1) return
    lastWindowSize.current = { width, height }
    appWindow.setSize(new LogicalSize(width, height)).catch(console.error)
  }, [contentSize])

  useEffect(() => {
    fetchStats()
    const id = setInterval(fetchStats, 500)
    return () => clearInterval(id)
  }, [fetchStats])

  useEffect(() => {
    if (!stats) return
    setNetworkHistory(prev => {
      const last = prev[prev.length - 1]
      const smoothing = 0.35
      const downSample = last ? last.down + (stats.net_down_kbps - last.down) * smoothing : stats.net_down_kbps
      const upSample = last ? last.up + (stats.net_up_kbps - last.up) * smoothing : stats.net_up_kbps
      const next = [...prev, { down: downSample, up: upSample }]
      return next.length > 80 ? next.slice(-80) : next
    })
    setCpuHistory(prev => {
      const next = [...prev, Math.round(stats.cpu_percent)]
      return next.length > 80 ? next.slice(-80) : next
    })
  }, [stats])

  const cpuPercent = useMemo(() => (!stats ? 0 : Math.round(stats.cpu_percent)), [stats])
  const memoryPercent = useMemo(() => (!stats || stats.memory_total_gb === 0 ? 0 : Math.round((stats.memory_used_gb / stats.memory_total_gb) * 100)), [stats])
  const diskPercent = useMemo(() => (!stats || stats.disk_total_gb === 0 ? 0 : Math.round((stats.disk_used_gb / stats.disk_total_gb) * 100)), [stats])

  const networkSparkline = useMemo(() => {
    if (networkHistory.length < 2) return null
    const W = 320; const H = 52
    const points = networkHistory
    const maxValue = Math.max(1, ...points.map(p => Math.max(p.down, p.up)))
    const buildPath = (sel: (p: { down: number; up: number }) => number) =>
      points.map((p, i) => {
        const x = (i / (points.length - 1)) * W
        const y = H - (sel(p) / maxValue) * (H - 4)
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
      }).join(' ')
    const buildArea = (sel: (p: { down: number; up: number }) => number) => {
      const line = points.map((p, i) => {
        const x = (i / (points.length - 1)) * W
        const y = H - (sel(p) / maxValue) * (H - 4)
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
      }).join(' ')
      return `${line} L ${W} ${H} L 0 ${H} Z`
    }
    return { W, H, downPath: buildPath(p => p.down), upPath: buildPath(p => p.up), downArea: buildArea(p => p.down) }
  }, [networkHistory])

  const cpuSparkline = useMemo(() => {
    if (cpuHistory.length < 2) return null
    const W = 320; const H = 36
    const buildArea = () => {
      const line = cpuHistory.map((v, i) => {
        const x = (i / (cpuHistory.length - 1)) * W
        const y = H - (v / 100) * (H - 2)
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
      }).join(' ')
      return `${line} L ${W} ${H} L 0 ${H} Z`
    }
    return { W, H, area: buildArea() }
  }, [cpuHistory])

  useEffect(() => {
    const storedUnit = localStorage.getItem('temperature-unit')
    const storedAccent = localStorage.getItem('accent-color')
    if (storedUnit === 'celsius' || storedUnit === 'fahrenheit') setTemperatureUnit(storedUnit)
    if (storedAccent && storedAccent in ACCENT_OPTIONS) setAccentColor(storedAccent as AccentKey)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { localStorage.setItem('temperature-unit', temperatureUnit) }, [temperatureUnit])
  useEffect(() => { localStorage.setItem('accent-color', accentColor) }, [accentColor])

  function handleQuitApp() { emit('quit') }

  function formatTemperature() {
    if (!stats) return '—'
    if (stats.temperature_c === null) return 'N/A'
    const value = temperatureUnit === 'celsius' ? stats.temperature_c : stats.temperature_c * 9 / 5 + 32
    return `${value.toFixed(1)}°${temperatureUnit === 'celsius' ? 'C' : 'F'}`
  }

  function formatRate(kbps: number | undefined) {
    if (!kbps || kbps < 0.1) return '0 B/s'
    if (kbps < 1024) return `${kbps.toFixed(1)} KB/s`
    return `${(kbps / 1024).toFixed(2)} MB/s`
  }

  const latestNetwork = networkHistory[networkHistory.length - 1]

  const tempValue = stats?.temperature_c ?? null
  const tempPercent = tempValue !== null ? Math.min(100, Math.max(0, (tempValue / 100) * 100)) : 0
  const tempColor = tempValue !== null
    ? tempValue > 80 ? '#fb7185' : tempValue > 60 ? '#fbbf24' : accent.hex
    : accent.hex

  return (
    <div
      ref={containerRef}
      className="m-2.5 w-[340px] text-white/90"
      style={{ fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont' }}
    >
      {/* Header bar */}
      <div className="flex items-center justify-between px-3 pb-2.5 pt-1">
        <div className="flex items-center gap-2">
          <div className="relative flex h-5 w-5 items-center justify-center">
            <div
              className="absolute inset-0 rounded-full opacity-30 animate-pulse-soft"
              style={{ background: accent.hex, filter: `blur(4px)` }}
            />
            <div className="relative h-2 w-2 rounded-full" style={{ background: accent.hex }} />
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">Pulse</span>
        </div>
        <div className="flex items-center gap-3">
          <LiveClock />
          {isFetching && (
            <div className="h-1.5 w-1.5 rounded-full animate-pulse" style={{ background: accent.hex }} />
          )}
          <button
            onClick={() => setIsSettingsOpen(p => !p)}
            className="flex items-center justify-center rounded-md p-1 text-white/40 transition hover:bg-white/10 hover:text-white/80"
            title="Settings (⌘,)"
          >
            <Settings2 className="h-3.5 w-3.5 stroke-[1.5px]" />
          </button>
        </div>
      </div>

      {error && (
        <div className="mx-2 mb-2 rounded-md border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Settings panel */}
      {isSettingsOpen && (
        <div className="mx-2 mb-2.5 overflow-hidden rounded-xl border border-white/10 bg-white/5">
          <div className="px-3 pt-3 pb-2 border-b border-white/8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">Settings</p>
          </div>
          <div className="space-y-3 p-3">
            <div className="space-y-1.5">
              <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Temperature unit</p>
              <div className="flex gap-1.5">
                {(['celsius', 'fahrenheit'] as const).map(unit => (
                  <button
                    key={unit}
                    onClick={() => setTemperatureUnit(unit)}
                    className="flex-1 rounded-lg border py-1 text-[11px] font-medium transition-all"
                    style={temperatureUnit === unit
                      ? { borderColor: accent.hex, background: `${accent.hex}22`, color: accent.hex }
                      : { borderColor: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.45)' }
                    }
                  >
                    {unit === 'celsius' ? '°C Celsius' : '°F Fahrenheit'}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-white/35">
                <Palette className="h-2.5 w-2.5" />
                Accent
              </p>
              <div className="flex gap-2">
                {(Object.keys(ACCENT_OPTIONS) as AccentKey[]).map(opt => (
                  <button
                    key={opt}
                    onClick={() => setAccentColor(opt)}
                    title={opt}
                    className="h-6 w-6 rounded-full transition-all"
                    style={{
                      background: ACCENT_OPTIONS[opt].hex,
                      boxShadow: accentColor === opt
                        ? `0 0 0 2px #111, 0 0 0 3.5px ${ACCENT_OPTIONS[opt].hex}, 0 0 8px ${ACCENT_OPTIONS[opt].glow}`
                        : 'none',
                      opacity: accentColor === opt ? 1 : 0.55,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="flex border-t border-white/8">
            <button
              onClick={() => { fetchStats() }}
              disabled={isFetching}
              className="flex flex-1 items-center justify-center gap-1.5 py-2 text-[11px] text-white/50 transition hover:bg-white/5 hover:text-white/80 disabled:opacity-40"
            >
              <RefreshCw className={`h-3 w-3 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <div className="w-px bg-white/8" />
            <button
              onClick={handleQuitApp}
              className="flex flex-1 items-center justify-center gap-1.5 py-2 text-[11px] text-white/50 transition hover:bg-red-500/10 hover:text-red-300"
            >
              <PowerOff className="h-3 w-3" />
              Quit
            </button>
          </div>
        </div>
      )}

      {/* Gauge row: CPU · Memory · Disk */}
      <div className="mx-2 mb-2.5 grid grid-cols-3 gap-2">
        {[
          { label: 'CPU', value: cpuPercent, icon: <Cpu className="h-3 w-3" /> },
          { label: 'Memory', value: memoryPercent, icon: <Gauge className="h-3 w-3" /> },
          { label: 'Disk', value: diskPercent, icon: <HardDrive className="h-3 w-3" /> },
        ].map(({ label, value, icon }) => (
          <div
            key={label}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-white/8 bg-white/[0.04] py-3"
            style={{ boxShadow: value > 80 ? `inset 0 0 20px ${accent.glow}` : undefined }}
          >
            <RadialGauge value={value} size={56} stroke={accent.hex} glow={accent.glow} />
            <div className="text-center">
              <p className="text-base font-bold text-white leading-none">{stats ? `${value}%` : '—'}</p>
              <p className="mt-0.5 flex items-center justify-center gap-1 text-[9px] uppercase tracking-[0.2em] text-white/40">
                {icon}{label}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* CPU history sparkline */}
      <div className="mx-2 mb-2.5 overflow-hidden rounded-xl border border-white/8 bg-white/[0.04]">
        <div className="flex items-center justify-between px-3 pt-2.5 pb-1">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-white/40">
            <Cpu className="h-2.5 w-2.5" />
            CPU History
          </p>
          <p className="text-[10px] text-white/30 font-mono">last 40s</p>
        </div>
        <div className="px-2 pb-2">
          {cpuSparkline ? (
            <svg width="100%" height="36" viewBox={`0 0 ${cpuSparkline.W} ${cpuSparkline.H}`} preserveAspectRatio="none">
              <defs>
                <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={accent.hex} stopOpacity="0.3" />
                  <stop offset="100%" stopColor={accent.hex} stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d={cpuSparkline.area} fill="url(#cpuGrad)" />
              <path
                d={cpuSparkline.area.split(' L')[0] + cpuSparkline.area.split(' L').slice(1, -2).map(s => ' L' + s).join('')}
                stroke={accent.hex}
                strokeWidth="1.5"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ filter: `drop-shadow(0 0 3px ${accent.glow})` }}
              />
            </svg>
          ) : (
            <div className="flex h-9 items-center">
              <p className="text-[11px] text-white/30">Collecting data…</p>
            </div>
          )}
        </div>
      </div>

      {/* Stats row: Load · Temp */}
      <div className="mx-2 mb-2.5 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-white/8 bg-white/[0.04] px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-white/40">
            <Activity className="h-2.5 w-2.5" />
            Load avg
          </p>
          <p className="mt-1.5 text-2xl font-bold leading-none text-white">
            {stats ? stats.load_avg_one.toFixed(2) : '—'}
          </p>
          <p className="mt-0.5 text-[10px] text-white/30">1-minute</p>
        </div>
        <div className="rounded-xl border border-white/8 bg-white/[0.04] px-3 py-2.5">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-white/40">
              <Thermometer className="h-2.5 w-2.5" />
              Temp
            </p>
            {tempValue !== null && (
              <button
                onClick={() => setTemperatureUnit(u => u === 'celsius' ? 'fahrenheit' : 'celsius')}
                className="text-[9px] text-white/25 hover:text-white/60 transition"
              >
                {temperatureUnit === 'celsius' ? '°C' : '°F'}
              </button>
            )}
          </div>
          <p className="mt-1.5 text-2xl font-bold leading-none" style={{ color: tempColor }}>
            {formatTemperature()}
          </p>
          {tempValue !== null && (
            <ProgressBar
              progress={tempPercent}
              className="mt-1.5 w-full h-1"
              colorClass=""
              colorStyle={{ background: tempColor, boxShadow: `0 0 6px ${tempColor}55` }}
            />
          )}
        </div>
      </div>

      {/* Memory detail */}
      <div className="mx-2 mb-2.5 rounded-xl border border-white/8 bg-white/[0.04] px-3 py-2.5">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-white/40">
            <Gauge className="h-2.5 w-2.5" />
            Memory
          </p>
          <p className="text-[10px] text-white/40 font-mono">
            {stats ? `${stats.memory_used_gb.toFixed(1)} / ${stats.memory_total_gb.toFixed(1)} GB` : '—'}
          </p>
        </div>
        <ProgressBar
          progress={memoryPercent}
          className="mt-2 w-full h-1.5"
          colorClass={accent.bar}
        />
        <div className="mt-1.5 flex justify-between">
          <span className="text-[10px] text-white/30">Used</span>
          <span className="text-[10px] font-semibold" style={{ color: accent.hex }}>{memoryPercent}%</span>
        </div>
      </div>

      {/* Disk detail */}
      <div className="mx-2 mb-2.5 rounded-xl border border-white/8 bg-white/[0.04] px-3 py-2.5">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-white/40">
            <HardDrive className="h-2.5 w-2.5" />
            Disk
          </p>
          <p className="text-[10px] text-white/40 font-mono">
            {stats ? `${stats.disk_used_gb.toFixed(1)} / ${stats.disk_total_gb.toFixed(1)} GB` : '—'}
          </p>
        </div>
        <ProgressBar
          progress={diskPercent}
          className="mt-2 w-full h-1.5"
          colorClass={accent.bar}
        />
        <div className="mt-1.5 flex justify-between">
          <span className="text-[10px] text-white/30">Used</span>
          <span className="text-[10px] font-semibold" style={{ color: accent.hex }}>{diskPercent}%</span>
        </div>
      </div>

      {/* Network section */}
      <div className="mx-2 mb-2.5 overflow-hidden rounded-xl border border-white/8 bg-white/[0.04]">
        <div className="flex items-center justify-between px-3 pt-2.5 pb-1.5">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-white/40">
            <Wifi className="h-2.5 w-2.5" />
            Network
          </p>
          <p className="text-[10px] text-white/30 font-mono">last 40s</p>
        </div>

        <div className="px-2">
          {networkSparkline ? (
            <svg width="100%" height="52" viewBox={`0 0 ${networkSparkline.W} ${networkSparkline.H}`} preserveAspectRatio="none">
              <defs>
                <linearGradient id="netDownGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={accent.hex} stopOpacity="0.25" />
                  <stop offset="100%" stopColor={accent.hex} stopOpacity="0.01" />
                </linearGradient>
              </defs>
              <path d={networkSparkline.downArea} fill="url(#netDownGrad)" />
              <path
                d={networkSparkline.upPath}
                stroke={accent.muted}
                strokeWidth="1.2"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.6"
              />
              <path
                d={networkSparkline.downPath}
                stroke={accent.hex}
                strokeWidth="1.8"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ filter: `drop-shadow(0 0 3px ${accent.glow})` }}
              />
            </svg>
          ) : (
            <div className="flex h-14 items-center px-1">
              <p className="text-[11px] text-white/30">Collecting data…</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 divide-x divide-white/8 border-t border-white/8">
          <div className="flex items-center gap-2 px-3 py-2">
            <ArrowDownToLine className="h-3 w-3 text-white/30" />
            <div>
              <p className="text-[9px] uppercase tracking-[0.18em] text-white/30">Down</p>
              <p className="text-sm font-semibold" style={{ color: accent.hex }}>
                {formatRate(latestNetwork?.down ?? stats?.net_down_kbps)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-2">
            <ArrowUpToLine className="h-3 w-3 text-white/30" />
            <div>
              <p className="text-[9px] uppercase tracking-[0.18em] text-white/30">Up</p>
              <p className="text-sm font-semibold text-white/70">
                {formatRate(latestNetwork?.up ?? stats?.net_up_kbps)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-3 pt-0.5 pb-1.5">
        <button
          onClick={handleQuitApp}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] text-white/30 transition hover:bg-white/5 hover:text-white/60"
        >
          <PowerOff className="h-3 w-3" />
          Quit
        </button>
        <button
          onClick={fetchStats}
          disabled={isFetching}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] text-white/30 transition hover:bg-white/5 hover:text-white/60 disabled:opacity-30"
        >
          <RefreshCw className={`h-3 w-3 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>
    </div>
  )
}
