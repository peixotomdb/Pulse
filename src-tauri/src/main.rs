//! Pulse: a small macOS menu bar system monitor.
//!
//! The Rust side owns the tray icon and its live title ([`tray`]), the popover
//! window, metric collection ([`stats`]) and the login item ([`autostart`]).
//! The React frontend polls [`stats::get_system_stats`] over Tauri IPC and
//! renders it.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod autostart;
mod stats;
mod tray;

use tauri::{
    AppHandle, CustomMenuItem, Manager, SystemTray, SystemTrayEvent, SystemTrayMenu, Window,
    WindowEvent,
};
use tauri_plugin_positioner::{Position, WindowExt};
use window_vibrancy::{apply_vibrancy, NSVisualEffectMaterial, NSVisualEffectState};

const MAIN_WINDOW: &str = "main";
const TRAY_ICON: &[u8] = include_bytes!("../icons/pulse.png");

/// Debug builds started with `PULSE_SHOW_ON_START=1` open the popover at once
/// and keep it open when it loses focus, so a script can screenshot it.
fn screenshot_mode() -> bool {
    cfg!(debug_assertions) && std::env::var_os("PULSE_SHOW_ON_START").is_some()
}

/// Exits the app. Called from the Quit buttons and the ⌘Q shortcut.
#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

/// Shows the popover under the tray icon, or hides it when it is already visible.
fn toggle_window(window: &Window) {
    let _ = window.move_window(Position::TrayCenter);
    let visible = window.is_visible().unwrap_or(false);
    if visible {
        let _ = window.hide();
    } else {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn main() {
    let tray_menu = SystemTrayMenu::new()
        .add_item(CustomMenuItem::new("quit", "Quit Pulse").accelerator("Cmd+Q"));

    tauri::Builder::default()
        .plugin(tauri_plugin_positioner::init())
        .invoke_handler(tauri::generate_handler![
            stats::get_system_stats,
            tray::set_tray_mode,
            autostart::get_launch_at_login,
            autostart::set_launch_at_login,
            quit
        ])
        .system_tray(
            SystemTray::new()
                .with_menu(tray_menu)
                .with_icon(tauri::Icon::Raw(TRAY_ICON.to_vec())),
        )
        .setup(|app| {
            // Accessory apps have no Dock icon and no app menu: tray only.
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            let window = app
                .get_window(MAIN_WINDOW)
                .expect("main window is declared in tauri.conf.json");

            // Native frosted glass behind the transparent webview.
            apply_vibrancy(
                &window,
                NSVisualEffectMaterial::Menu,
                Some(NSVisualEffectState::Active),
                Some(6.0),
            )
            .expect("vibrancy is only supported on macOS");

            tray::start(app.handle());

            // Lets the screenshot script capture the popover without a tray click.
            if screenshot_mode() {
                // TrayCenter is only known after a tray event, so centre it instead.
                let _ = window.move_window(Position::Center);
                let _ = window.show();
            }

            Ok(())
        })
        .on_system_tray_event(|app, event| {
            tauri_plugin_positioner::on_tray_event(app, &event);
            match event {
                SystemTrayEvent::LeftClick { .. } => {
                    if let Some(window) = app.get_window(MAIN_WINDOW) {
                        toggle_window(&window);
                    }
                }
                SystemTrayEvent::MenuItemClick { id, .. } if id == "quit" => app.exit(0),
                _ => {}
            }
        })
        .on_window_event(|event| {
            // Behave like a system popover: clicking anywhere else dismisses it.
            if let WindowEvent::Focused(false) = event.event() {
                if !screenshot_mode() {
                    let _ = event.window().hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
