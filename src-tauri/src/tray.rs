//! Live value in the menu bar, next to the tray icon.
//!
//! A background thread updates the tray title every [`INTERVAL`] according to
//! the mode chosen in Settings. Off by default: the icon alone is the default
//! look, the number is opt-in.

use crate::stats;
use once_cell::sync::Lazy;
use std::{sync::Mutex, thread, time::Duration};
use tauri::AppHandle;

const INTERVAL: Duration = Duration::from_secs(2);

static MODE: Lazy<Mutex<TrayMode>> = Lazy::new(|| Mutex::new(TrayMode::Off));

/// What the menu bar shows next to the icon.
#[derive(Clone, Copy, PartialEq, Eq, serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum TrayMode {
    Off,
    Cpu,
    Memory,
}

/// Called by the frontend on startup (restoring the persisted choice) and
/// whenever the user changes it in Settings. Applies immediately.
#[tauri::command]
pub fn set_tray_mode(app: AppHandle, mode: TrayMode) {
    *MODE.lock().expect("Tray mode lock poisoned") = mode;
    apply(&app);
}

/// Starts the updater thread. Idempotent per process: call once from `setup`.
pub fn start(app: AppHandle) {
    thread::Builder::new()
        .name("tray-title".into())
        .spawn(move || loop {
            apply(&app);
            thread::sleep(INTERVAL);
        })
        .expect("failed to spawn the tray title thread");
}

fn apply(app: &AppHandle) {
    let mode = *MODE.lock().expect("Tray mode lock poisoned");
    let title = match mode {
        TrayMode::Off => String::new(),
        TrayMode::Cpu => format!("{:.0}%", stats::quick_cpu_memory().0),
        TrayMode::Memory => format!("{:.0}%", stats::quick_cpu_memory().1),
    };
    let _ = app.tray_handle().set_title(&title);
}
