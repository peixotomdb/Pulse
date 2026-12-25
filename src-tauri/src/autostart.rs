//! "Launch at login" through a LaunchAgent plist in `~/Library/LaunchAgents`.
//!
//! The registered path is the `.app` bundle when Pulse runs from one, so the
//! agent survives app updates that keep the bundle in place. From `tauri dev`
//! the raw debug binary is registered instead, which is fine for testing.

use auto_launch::{AutoLaunch, AutoLaunchBuilder, MacOSLaunchMode};
use std::{env, path::PathBuf};

fn app_path() -> Option<PathBuf> {
    let exe = env::current_exe().ok()?;
    // <bundle>.app/Contents/MacOS/<exe>
    let bundle = exe.parent()?.parent()?.parent()?;
    if bundle.extension().is_some_and(|ext| ext == "app") {
        Some(bundle.to_path_buf())
    } else {
        Some(exe)
    }
}

fn launcher() -> Result<AutoLaunch, String> {
    let path = app_path().ok_or("cannot resolve the app path")?;
    AutoLaunchBuilder::new()
        .set_app_name("Pulse")
        .set_app_path(&path.to_string_lossy())
        .set_macos_launch_mode(MacOSLaunchMode::LaunchAgent)
        .build()
        .map_err(|e| e.to_string())
}

/// Whether a login item for Pulse is currently registered.
#[tauri::command]
pub fn get_launch_at_login() -> Result<bool, String> {
    launcher()?.is_enabled().map_err(|e| e.to_string())
}

/// Registers or removes the login item.
#[tauri::command]
pub fn set_launch_at_login(enabled: bool) -> Result<(), String> {
    let launcher = launcher()?;
    let result = if enabled {
        launcher.enable()
    } else {
        launcher.disable()
    };
    result.map_err(|e| e.to_string())
}
