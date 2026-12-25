//! System metrics collection.
//!
//! Everything here is read through [`sysinfo`]. The expensive handles
//! (`System`, `Networks`, `Components`, `Disks`) are created once and
//! refreshed on every call, so a 500 ms poll stays cheap.

use once_cell::sync::Lazy;
use std::{path::Path, sync::Mutex, time::Instant};
use sysinfo::{Components, Disks, Networks, System};

static SYSTEM: Lazy<Mutex<System>> = Lazy::new(|| Mutex::new(System::new_all()));
static NETWORKS: Lazy<Mutex<Networks>> =
    Lazy::new(|| Mutex::new(Networks::new_with_refreshed_list()));
static COMPONENTS: Lazy<Mutex<Components>> =
    Lazy::new(|| Mutex::new(Components::new_with_refreshed_list()));
static DISKS: Lazy<Mutex<Disks>> = Lazy::new(|| Mutex::new(Disks::new_with_refreshed_list()));
static NETWORK_SNAPSHOT: Lazy<Mutex<Option<NetworkSample>>> = Lazy::new(|| Mutex::new(None));

/// Cumulative byte counters at a point in time, used to derive throughput.
#[derive(Clone, Copy)]
struct NetworkSample {
    rx_total: u64,
    tx_total: u64,
    instant: Instant,
}

/// One snapshot of the machine, serialised to the frontend as camel-free
/// snake_case so the TypeScript `SystemStats` type mirrors it one to one.
#[derive(Clone, serde::Serialize)]
pub struct SystemStats {
    pub cpu_percent: f32,
    pub memory_used_gb: f32,
    pub memory_total_gb: f32,
    pub disk_used_gb: f32,
    pub disk_total_gb: f32,
    pub net_down_kbps: f32,
    pub net_up_kbps: f32,
    /// `None` when no readable thermal sensor exists (common in VMs).
    pub temperature_c: Option<f32>,
    pub load_avg_one: f32,
}

/// Tauri command polled by the frontend. Returns a fresh [`SystemStats`].
#[tauri::command]
pub fn get_system_stats() -> SystemStats {
    let (cpu_percent, memory_used_gb, memory_total_gb) = {
        let mut system = SYSTEM.lock().expect("System lock poisoned");
        system.refresh_cpu();
        system.refresh_memory();
        (
            system.global_cpu_info().cpu_usage(),
            bytes_to_gb(system.used_memory()),
            bytes_to_gb(system.total_memory()),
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
        memory_used_gb,
        memory_total_gb,
        disk_used_gb: bytes_to_gb(disk_used),
        disk_total_gb: bytes_to_gb(disk_total),
        net_down_kbps,
        net_up_kbps,
        temperature_c,
        load_avg_one: System::load_average().one as f32,
    }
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
        assert!(stats.net_down_kbps >= 0.0 && stats.net_up_kbps >= 0.0);
    }
}
