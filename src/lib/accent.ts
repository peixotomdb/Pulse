/** Accent palettes the user can pick in Settings. Keys are persisted in localStorage. */
export const ACCENT_OPTIONS = {
  violet:  { bar: 'bg-violet-400',  hex: '#a78bfa', muted: '#c4b5fd', glow: 'rgba(167,139,250,0.35)' },
  sky:     { bar: 'bg-sky-400',     hex: '#38bdf8', muted: '#7dd3fc', glow: 'rgba(56,189,248,0.35)' },
  emerald: { bar: 'bg-emerald-400', hex: '#34d399', muted: '#6ee7b7', glow: 'rgba(52,211,153,0.35)' },
  amber:   { bar: 'bg-amber-400',   hex: '#fbbf24', muted: '#fcd34d', glow: 'rgba(251,191,36,0.35)' },
  rose:    { bar: 'bg-rose-400',    hex: '#fb7185', muted: '#fda4af', glow: 'rgba(251,113,133,0.35)' },
} as const

export type AccentKey = keyof typeof ACCENT_OPTIONS
export type Accent = (typeof ACCENT_OPTIONS)[AccentKey]

export const ACCENT_KEYS = Object.keys(ACCENT_OPTIONS) as AccentKey[]

export function isAccentKey(value: unknown): value is AccentKey {
  return typeof value === 'string' && value in ACCENT_OPTIONS
}
