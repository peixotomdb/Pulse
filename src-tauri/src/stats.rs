//! System metrics collection.
//!
//! Everything here is read through [`sysinfo`] and [`starship_battery`]. The
//! expensive handles (`System`, `Networks`, `Components`, `Disks`, the battery
//! `Manager`) are created once and refreshed on every call, so a 500 ms poll
//! stays cheap. The process table is the one costly refresh and is only
//! rebuilt every [`PROCESS_REFRESH_EVERY`] polls.

use once_cell::sync::Lazy;
use starship_battery::{units::ratio::percent, units::time::minute, Manager, State};
use std::{path::Path, sync::Mutex, time::Instant};
use sysinfo::{Components, Disks, Networks, ProcessRefreshKind, System};

static SYSTEM: Lazy<Mutex<System>> = Lazy::new(|| Mutex::new(System::new_all()));
static NETWORKS: Lazy<Mutex<Networks>> =
    Lazy::new(|| Mutex::new(Networks::new_with_refreshed_list()));
static COMPONENTS: Lazy<Mutex<Components>> =
    Lazy::new(|| Mutex::new(Components::new_with_refreshed_list()));
static DISKS: Lazy<Mutex<Disks>> = Lazy::new(|| Mutex::new(Disks::new_with_refreshed_list()));
static NETWORK_SNAPSHOT: Lazy<Mutex<Option<NetworkSample>>> = Lazy::new(|| Mutex::new(None));
static BATTERY: Lazy<Option<Manager>> = Lazy::new(|| Manager::new().ok());
static PROCESS_CACHE: Lazy<Mutex<ProcessCache>> = Lazy::new(|| Mutex::new(ProcessCache::default()));

/// Rebuild the process table once every N polls (N × 500 ms).
const PROCESS_REFRESH_EVERY: u32 = 4;
/// How many processes to return in each of the two top lists.
const TOP_PROCESSES: usize = 5;

/// Cumulative byte counters at a point in time, used to derive throughput.
#[derive(Clone, Copy)]
struct NetworkSample {
    rx_total: u64,
    tx_total: u64,
    instant: Instant,
}

#[derive(Default)]
struct ProcessCache {
    polls_since_refresh: u32,
    by_cpu: Vec<ProcessInfo>,
    by_memory: Vec<ProcessInfo>,
}

/// One row of the "top processes" lists.
#[derive(Clone, serde::Serialize)]
pub struct ProcessInfo {
    pub pid: u32,
    pub name: String,
    /// Percent of one core, so a multi-threaded process can exceed 100 (same as Activity Monitor).
    pub cpu_percent: f32,
    pub memory_mb: f32,
}

/// Battery snapshot. Absent on desktops and in virtual machines.
#[derive(Clone, serde::Serialize)]
pub struct BatteryInfo {
    pub percent: f32,
    /// "charging", "discharging", "full", "empty", "paused" or "unknown".
    pub state: String,
    /// Minutes until empty (discharging) or until full (charging), when the OS can estimate it.
    pub minutes_remaining: Option<u32>,
    /// Current full capacity as a percentage of the design capacity.
    pub health_percent: f32,
    pub cycle_count: Option<u32>,
}

/// One snapshot of the machine, serialised to the frontend in snake_case so
/// the TypeScript `SystemStats` type mirrors it one to one.
#[derive(Clone, serde::Serialize)]
pub struct SystemStats {
    pub cpu_percent: f32,
    /// Per-core usage, 0 to 100 each, in the OS order.
    pub cpu_cores: Vec<f32>,
    pub memory_used_gb: f32,
    pub memory_total_gb: f32,
    pub swap_used_gb: f32,
    pub swap_total_gb: f32,
    pub disk_used_gb: f32,
    pub disk_total_gb: f32,
    pub net_down_kbps: f32,
    pub net_up_kbps: f32,
    /// `None` when no readable thermal sensor exists (common in VMs).
    pub temperature_c: Option<f32>,
    pub load_avg_one: f32,
    pub uptime_secs: u64,
    pub battery: Option<BatteryInfo>,
    pub top_cpu: Vec<ProcessInfo>,
    pub top_memory: Vec<ProcessInfo>,
}

/// Tauri command polled by the frontend. Returns a fresh [`SystemStats`].
#[tauri::command]
pub fn get_system_stats() -> SystemStats {
    if demo::enabled() {
        return demo::stats();
    }
    real_system_stats()
}

fn real_system_stats() -> SystemStats {
    let (cpu_percent, cpu_cores, memory, swap, processes) = {
        let mut system = SYSTEM.lock().expect("System lock poisoned");
        system.refresh_cpu();
        system.refresh_memory();
        let processes = top_processes(&mut system);
        (
            system.global_cpu_info().cpu_usage(),
            system.cpus().iter().map(|cpu| cpu.cpu_usage()).collect(),
            (
                bytes_to_gb(system.used_memory()),
                bytes_to_gb(system.total_memory()),
            ),
            (
                bytes_to_gb(system.used_swap()),
                bytes_to_gb(system.total_swap()),
            ),
            processes,
        )
    };

    let (disk_used, disk_total) = {
        let mut disks = DISKS.lock().expect("Disks lock poisoned");
        disks.refresh();
        root_disk_usage(&disks)
    };

    let (net_down_kbps, net_up_kbps) = {
        let mut networks = NETWORKS.lock().expect("Networks lock poisoned");
        networks.refresh();
        network_rates(&networks)
    };

    let temperature_c = {
        let mut components = COMPONENTS.lock().expect("Components lock poisoned");
        components.refresh();
        hottest_component(&components)
    };

    SystemStats {
        cpu_percent,
        cpu_cores,
        memory_used_gb: memory.0,
        memory_total_gb: memory.1,
        swap_used_gb: swap.0,
        swap_total_gb: swap.1,
        disk_used_gb: bytes_to_gb(disk_used),
        disk_total_gb: bytes_to_gb(disk_total),
        net_down_kbps,
        net_up_kbps,
        temperature_c,
        load_avg_one: System::load_average().one as f32,
        uptime_secs: System::uptime(),
        battery: battery_info(),
        top_cpu: processes.0,
        top_memory: processes.1,
    }
}

/// Global CPU and memory usage only, for the tray title. Cheap enough to call
/// from a second thread; `sysinfo` computes CPU usage from the delta since the
/// previous refresh, whichever caller made it.
pub fn quick_cpu_memory() -> (f32, f32) {
    let mut system = SYSTEM.lock().expect("System lock poisoned");
    system.refresh_cpu();
    system.refresh_memory();
    let memory = if system.total_memory() == 0 {
        0.0
    } else {
        system.used_memory() as f32 / system.total_memory() as f32 * 100.0
    };
    (system.global_cpu_info().cpu_usage(), memory)
}

/// `(by CPU, by memory)` top lists, rebuilt every [`PROCESS_REFRESH_EVERY`]
/// polls and served from cache in between.
fn top_processes(system: &mut System) -> (Vec<ProcessInfo>, Vec<ProcessInfo>) {
    let mut cache = PROCESS_CACHE.lock().expect("Process cache lock poisoned");
    cache.polls_since_refresh += 1;
    let first = cache.by_cpu.is_empty() && cache.by_memory.is_empty();

    if first || cache.polls_since_refresh >= PROCESS_REFRESH_EVERY {
        system.refresh_processes_specifics(ProcessRefreshKind::new().with_cpu().with_memory());

        let mut all: Vec<ProcessInfo> = system
            .processes()
            .values()
            .map(|p| ProcessInfo {
                pid: p.pid().as_u32(),
                name: p.name().to_string(),
                cpu_percent: p.cpu_usage(),
                memory_mb: p.memory() as f32 / 1024.0 / 1024.0,
            })
            .collect();

        all.sort_by(|a, b| b.cpu_percent.total_cmp(&a.cpu_percent));
        cache.by_cpu = all.iter().take(TOP_PROCESSES).cloned().collect();
        all.sort_by(|a, b| b.memory_mb.total_cmp(&a.memory_mb));
        cache.by_memory = all.into_iter().take(TOP_PROCESSES).collect();
        cache.polls_since_refresh = 0;
    }

    (cache.by_cpu.clone(), cache.by_memory.clone())
}

/// First battery reported by the OS, if any.
fn battery_info() -> Option<BatteryInfo> {
    let manager = BATTERY.as_ref()?;
    let battery = manager.batteries().ok()?.next()?.ok()?;

    let state = match battery.state() {
        State::Charging => "charging",
        State::Discharging => "discharging",
        State::Full => "full",
        State::Empty => "empty",
        State::Paused => "paused",
        State::Unknown => "unknown",
    };

    let minutes_remaining = battery
        .time_to_empty()
        .or_else(|| battery.time_to_full())
        .map(|t| t.get::<minute>().round().max(0.0) as u32);

    Some(BatteryInfo {
        percent: battery.state_of_charge().get::<percent>(),
        state: state.to_string(),
        minutes_remaining,
        health_percent: battery.state_of_health().get::<percent>(),
        cycle_count: battery.cycle_count(),
    })
}

/// `(used, total)` bytes of the volume mounted at `/`, or of the largest
/// volume when the root is not listed. `(0, 0)` when there are no disks.
fn root_disk_usage(disks: &Disks) -> (u64, u64) {
    let mut selected: Option<(u64, u64)> = None;

    for disk in disks.iter() {
        let total = disk.total_space();
        let used = total.saturating_sub(disk.available_space());

        if disk.mount_point() == Path::new("/") {
            return (used, total);
        }

        match selected {
            Some((_, current_total)) if total <= current_total => {}
            _ => selected = Some((used, total)),
        }
    }

    selected.unwrap_or((0, 0))
}

/// Download and upload rates in KB/s since the previous call, summed over
/// all interfaces. The first call has nothing to compare with and returns 0.
fn network_rates(networks: &Networks) -> (f32, f32) {
    let (rx_total, tx_total) = networks.iter().fold((0u64, 0u64), |(rx, tx), (_, data)| {
        (
            rx.saturating_add(data.total_received()),
            tx.saturating_add(data.total_transmitted()),
        )
    });

    let now = Instant::now();
    let mut snapshot = NETWORK_SNAPSHOT
        .lock()
        .expect("Network snapshot lock poisoned");

    let rates = match *snapshot {
        Some(prev) => {
            let elapsed = now.duration_since(prev.instant).as_secs_f32().max(0.001);
            let down = rx_total.saturating_sub(prev.rx_total) as f32 / 1024.0 / elapsed;
            let up = tx_total.saturating_sub(prev.tx_total) as f32 / 1024.0 / elapsed;
            (down, up)
        }
        None => (0.0, 0.0),
    };

    *snapshot = Some(NetworkSample {
        rx_total,
        tx_total,
        instant: now,
    });

    rates
}

/// Highest finite temperature across all sensors. Best effort: which sensors
/// exist depends on the hardware and on what the OS exposes.
fn hottest_component(components: &Components) -> Option<f32> {
    components
        .iter()
        .map(|component| component.temperature())
        .filter(|temp| temp.is_finite())
        .reduce(f32::max)
}

fn bytes_to_gb(bytes: u64) -> f32 {
    bytes as f32 / 1024.0 / 1024.0 / 1024.0
}

/// Plausible, slowly moving fake data for screenshots and demos. Debug builds
/// only, enabled with `PULSE_DEMO=1`. Process names are made up, so a capture
/// never leaks what is really running on the machine.
mod demo {
    use super::{BatteryInfo, ProcessInfo, SystemStats};
    use std::sync::atomic::{AtomicU32, Ordering};

    static TICK: AtomicU32 = AtomicU32::new(0);

    pub fn enabled() -> bool {
        cfg!(debug_assertions) && std::env::var_os("PULSE_DEMO").is_some()
    }

    fn wave(t: f32, period: f32, phase: f32) -> f32 {
        ((t / period + phase) * std::f32::consts::TAU).sin()
    }

    pub fn stats() -> SystemStats {
        let t = TICK.fetch_add(1, Ordering::Relaxed) as f32;
        let cpu = 34.0 + 12.0 * wave(t, 23.0, 0.1) + 6.0 * wave(t, 7.0, 0.6);
        let cores = (0..10)
            .map(|i| (cpu + 25.0 * wave(t, 11.0 + i as f32, i as f32 * 0.37)).clamp(3.0, 97.0))
            .collect();
        let down = 1800.0 + 1400.0 * wave(t, 17.0, 0.3).max(0.0) + 300.0 * wave(t, 5.0, 0.0).abs();
        let up = 240.0 + 180.0 * wave(t, 13.0, 0.8).abs();

        let process = |name: &str, cpu_percent: f32, memory_mb: f32, pid: u32| ProcessInfo {
            pid,
            name: name.to_string(),
            cpu_percent,
            memory_mb,
        };

        SystemStats {
            cpu_percent: cpu.clamp(0.0, 100.0),
            cpu_cores: cores,
            memory_used_gb: 11.4 + 0.3 * wave(t, 40.0, 0.0),
            memory_total_gb: 16.0,
            swap_used_gb: 0.6,
            swap_total_gb: 2.0,
            disk_used_gb: 312.8,
            disk_total_gb: 494.4,
            net_down_kbps: down,
            net_up_kbps: up,
            temperature_c: Some(52.0 + 4.0 * wave(t, 30.0, 0.2)),
            load_avg_one: 2.41 + 0.4 * wave(t, 25.0, 0.5),
            uptime_secs: 3 * 86_400 + 4 * 3600 + 17 * 60,
            battery: Some(BatteryInfo {
                percent: 78.0,
                state: "discharging".to_string(),
                minutes_remaining: Some(5 * 60 + 12),
                health_percent: 94.0,
                cycle_count: Some(187),
            }),
            top_cpu: vec![
                process("Xcode", 48.2 + 6.0 * wave(t, 9.0, 0.0), 2960.0, 4821),
                process("Safari", 21.7 + 4.0 * wave(t, 6.0, 0.4), 1840.0, 1203),
                process("Docker", 12.4, 1120.0, 2390),
                process("Spotify", 6.8, 410.0, 3015),
                process("Terminal", 2.1, 96.0, 3344),
            ],
            top_memory: vec![
                process("Xcode", 48.2, 2960.0, 4821),
                process("Safari", 21.7, 1840.0, 1203),
                process("Docker", 12.4, 1120.0, 2390),
                process("Figma", 1.3, 980.0, 2771),
                process("Spotify", 6.8, 410.0, 3015),
            ],
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bytes_to_gb_converts_binary_gigabytes() {
        assert_eq!(bytes_to_gb(0), 0.0);
        assert_eq!(bytes_to_gb(1 << 30), 1.0);
        assert!((bytes_to_gb(16 * (1 << 30)) - 16.0).abs() < f32::EPSILON);
    }

    #[test]
    fn stats_are_sane_on_this_machine() {
        let stats = get_system_stats();
        assert!(stats.memory_total_gb > 0.0);
        assert!(stats.memory_used_gb <= stats.memory_total_gb);
        assert!(stats.disk_total_gb >= stats.disk_used_gb);
        assert!((0.0..=100.0).contains(&stats.cpu_percent));
        assert!(!stats.cpu_cores.is_empty());
        assert!(stats.cpu_cores.iter().all(|c| (0.0..=100.0).contains(c)));
        assert!(stats.net_down_kbps >= 0.0 && stats.net_up_kbps >= 0.0);
        assert!(stats.uptime_secs > 0);
        assert_eq!(stats.top_cpu.len(), TOP_PROCESSES.min(stats.top_cpu.len()));
        assert!(!stats.top_memory.is_empty());
        if let Some(battery) = stats.battery {
            assert!((0.0..=100.0).contains(&battery.percent));
            assert!(battery.health_percent > 0.0);
        }
    }

    #[test]
    fn top_lists_are_sorted_descending() {
        let stats = get_system_stats();
        assert!(stats
            .top_cpu
            .windows(2)
            .all(|w| w[0].cpu_percent >= w[1].cpu_percent));
        assert!(stats
            .top_memory
            .windows(2)
            .all(|w| w[0].memory_mb >= w[1].memory_mb));
    }
}
