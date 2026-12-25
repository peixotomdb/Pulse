import { MonitorDot, Palette, PowerOff, RefreshCw, Rocket } from 'lucide-react'
import { Card } from './card'
import { ACCENT_KEYS, ACCENT_OPTIONS, type Accent, type AccentKey } from '../lib/accent'
import type { TemperatureUnit, TrayMode } from '../lib/types'

type SettingsPanelProps = {
  accent: Accent
  accentKey: AccentKey
  onAccentChange: (key: AccentKey) => void
  unit: TemperatureUnit
  onUnitChange: (unit: TemperatureUnit) => void
  trayMode: TrayMode
  onTrayModeChange: (mode: TrayMode) => void
  /** `null` while the login item state is still being read. */
  launchAtLogin: boolean | null
  onLaunchAtLoginChange: (enabled: boolean) => void
  isFetching: boolean
  onRefresh: () => void
  onQuit: () => void
}

const UNITS: Array<{ value: TemperatureUnit; label: string }> = [
  { value: 'celsius', label: '°C Celsius' },
  { value: 'fahrenheit', label: '°F Fahrenheit' },
]

const TRAY_MODES: Array<{ value: TrayMode; label: string }> = [
  { value: 'off', label: 'Icon only' },
  { value: 'cpu', label: 'CPU %' },
  { value: 'memory', label: 'Memory %' },
]

type SegmentedProps<T extends string> = {
  options: Array<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
  accent: Accent
}

function Segmented<T extends string>({ options, value, onChange, accent }: SegmentedProps<T>) {
  return (
    <div className="flex gap-1.5">
      {options.map(option => {
        const active = value === option.value
        return (
          <button
            key={option.value}
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className="flex-1 rounded-lg border py-1 text-[11px] font-medium transition-all"
            style={active
              ? { borderColor: accent.hex, background: `${accent.hex}22`, color: accent.hex }
              : { borderColor: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.45)' }}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

function Label({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-white/35">
      {icon}
      {children}
    </p>
  )
}

export function SettingsPanel(props: SettingsPanelProps) {
  const { accent, accentKey, onAccentChange, unit, onUnitChange, trayMode, onTrayModeChange, launchAtLogin, onLaunchAtLoginChange, isFetching, onRefresh, onQuit } = props

  return (
    <Card className="overflow-hidden border-white/10 bg-white/5">
      <div className="border-b border-white/8 px-3 pb-2 pt-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">Settings</p>
      </div>

      <div className="space-y-3 p-3">
        <div className="space-y-1.5">
          <Label icon={<MonitorDot className="h-2.5 w-2.5" />}>Menu bar</Label>
          <Segmented options={TRAY_MODES} value={trayMode} onChange={onTrayModeChange} accent={accent} />
        </div>

        <div className="space-y-1.5">
          <Label>Temperature unit</Label>
          <Segmented options={UNITS} value={unit} onChange={onUnitChange} accent={accent} />
        </div>

        <div className="space-y-1.5">
          <Label icon={<Palette className="h-2.5 w-2.5" />}>Accent</Label>
          <div className="flex gap-2">
            {ACCENT_KEYS.map(key => {
              const option = ACCENT_OPTIONS[key]
              const active = accentKey === key
              return (
                <button
                  key={key}
                  onClick={() => onAccentChange(key)}
                  title={key}
                  aria-label={`${key} accent`}
                  aria-pressed={active}
                  className="h-6 w-6 rounded-full transition-all"
                  style={{
                    background: option.hex,
                    boxShadow: active ? `0 0 0 2px #111, 0 0 0 3.5px ${option.hex}, 0 0 8px ${option.glow}` : 'none',
                    opacity: active ? 1 : 0.55,
                  }}
                />
              )
            })}
          </div>
        </div>

        <button
          onClick={() => onLaunchAtLoginChange(!launchAtLogin)}
          disabled={launchAtLogin === null}
          role="switch"
          aria-checked={launchAtLogin === true}
          className="flex w-full items-center justify-between rounded-lg border border-white/10 px-2.5 py-1.5 transition hover:bg-white/5 disabled:opacity-40"
        >
          <span className="flex items-center gap-1.5 text-[11px] text-white/60">
            <Rocket className="h-3 w-3" />
            Launch at login
          </span>
          <span
            className="relative h-4 w-7 rounded-full transition-colors"
            style={{ background: launchAtLogin ? accent.hex : 'rgba(255,255,255,0.15)' }}
          >
            <span
              className="absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all"
              style={{ left: launchAtLogin ? 14 : 2 }}
            />
          </span>
        </button>
      </div>

      <div className="flex border-t border-white/8">
        <button
          onClick={onRefresh}
          disabled={isFetching}
          className="flex flex-1 items-center justify-center gap-1.5 py-2 text-[11px] text-white/50 transition hover:bg-white/5 hover:text-white/80 disabled:opacity-40"
        >
          <RefreshCw className={`h-3 w-3 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
        <div className="w-px bg-white/8" />
        <button
          onClick={onQuit}
          className="flex flex-1 items-center justify-center gap-1.5 py-2 text-[11px] text-white/50 transition hover:bg-red-500/10 hover:text-red-300"
        >
          <PowerOff className="h-3 w-3" />
          Quit
        </button>
      </div>
    </Card>
  )
}
