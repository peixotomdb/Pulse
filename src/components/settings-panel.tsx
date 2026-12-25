import { Palette, PowerOff, RefreshCw } from 'lucide-react'
import { Card } from './card'
import { ACCENT_KEYS, ACCENT_OPTIONS, type Accent, type AccentKey } from '../lib/accent'
import type { TemperatureUnit } from '../lib/types'

type SettingsPanelProps = {
  accent: Accent
  accentKey: AccentKey
  onAccentChange: (key: AccentKey) => void
  unit: TemperatureUnit
  onUnitChange: (unit: TemperatureUnit) => void
  isFetching: boolean
  onRefresh: () => void
  onQuit: () => void
}

const UNITS: Array<{ value: TemperatureUnit; label: string }> = [
  { value: 'celsius', label: '°C Celsius' },
  { value: 'fahrenheit', label: '°F Fahrenheit' },
]

export function SettingsPanel({ accent, accentKey, onAccentChange, unit, onUnitChange, isFetching, onRefresh, onQuit }: SettingsPanelProps) {
  return (
    <Card className="overflow-hidden bg-white/5 border-white/10">
      <div className="border-b border-white/8 px-3 pb-2 pt-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">Settings</p>
      </div>

      <div className="space-y-3 p-3">
        <div className="space-y-1.5">
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Temperature unit</p>
          <div className="flex gap-1.5">
            {UNITS.map(option => {
              const active = unit === option.value
              return (
                <button
                  key={option.value}
                  onClick={() => onUnitChange(option.value)}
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
        </div>

        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-white/35">
            <Palette className="h-2.5 w-2.5" />
            Accent
          </p>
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
