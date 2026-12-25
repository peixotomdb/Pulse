import type { TemperatureUnit } from './types'

/** Formats a throughput in KB/s as a short human string ("0 B/s", "29.2 KB/s", "1.40 MB/s"). */
export function formatRate(kbps: number | undefined): string {
  if (!kbps || kbps < 0.1) return '0 B/s'
  if (kbps < 1024) return `${kbps.toFixed(1)} KB/s`
  return `${(kbps / 1024).toFixed(2)} MB/s`
}

/** Formats a Celsius reading in the chosen unit, one decimal, with the degree symbol. */
export function formatTemperature(celsius: number, unit: TemperatureUnit): string {
  const value = unit === 'celsius' ? celsius : celsius * 9 / 5 + 32
  return `${value.toFixed(1)}°${unit === 'celsius' ? 'C' : 'F'}`
}

/** `used / total` as an integer percentage, 0 when total is unknown. */
export function percent(used: number, total: number): number {
  if (!total) return 0
  return Math.round((used / total) * 100)
}

/** Clamps a number into `[0, 100]`. */
export function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value))
}

/** Colour for a temperature reading: accent below 60 °C, amber to 80 °C, rose above. */
export function temperatureColor(celsius: number | null, accentHex: string): string {
  if (celsius === null) return accentHex
  if (celsius > 80) return '#fb7185'
  if (celsius > 60) return '#fbbf24'
  return accentHex
}
