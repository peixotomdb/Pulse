/** One sample of system metrics, as returned by the Rust `get_system_stats` command. */
export type SystemStats = {
  cpu_percent: number
  memory_used_gb: number
  memory_total_gb: number
  disk_used_gb: number
  disk_total_gb: number
  net_down_kbps: number
  net_up_kbps: number
  /** `null` when no temperature sensor is readable on this machine. */
  temperature_c: number | null
  load_avg_one: number
}

export type TemperatureUnit = 'celsius' | 'fahrenheit'

export type NetworkSample = { down: number; up: number }
