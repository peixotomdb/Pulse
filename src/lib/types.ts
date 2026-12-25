/** One sample of system metrics, as returned by the Rust `get_system_stats` command. */
export type SystemStats = {
  cpu_percent: number
  /** Per-core usage, 0 to 100 each, in the OS order. */
  cpu_cores: number[]
  memory_used_gb: number
  memory_total_gb: number
  swap_used_gb: number
  swap_total_gb: number
  disk_used_gb: number
  disk_total_gb: number
  net_down_kbps: number
  net_up_kbps: number
  /** `null` when no temperature sensor is readable on this machine. */
  temperature_c: number | null
  load_avg_one: number
  uptime_secs: number
  /** `null` on desktops and virtual machines. */
  battery: BatteryInfo | null
  top_cpu: ProcessInfo[]
  top_memory: ProcessInfo[]
}

export type BatteryState = 'charging' | 'discharging' | 'full' | 'empty' | 'paused' | 'unknown'

export type BatteryInfo = {
  percent: number
  state: BatteryState
  /** Minutes until empty or until full, when the OS can estimate it. */
  minutes_remaining: number | null
  /** Current full capacity as a percentage of the design capacity. */
  health_percent: number
  cycle_count: number | null
}

export type ProcessInfo = {
  pid: number
  name: string
  /** Percent of one core; multi-threaded processes can exceed 100. */
  cpu_percent: number
  memory_mb: number
}

export type TemperatureUnit = 'celsius' | 'fahrenheit'

/** What the menu bar shows next to the tray icon. Mirrors the Rust `TrayMode` enum. */
export type TrayMode = 'off' | 'cpu' | 'memory'

export type NetworkSample = { down: number; up: number }
