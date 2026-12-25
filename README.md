<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="docs/logo-light.jpg">
    <img src="docs/logo-dark.jpg" alt="Pulse" width="320">
  </picture>
</p>

<h3 align="center"><em>Your system. At a glance.</em></h3>

<p align="center">
  A small macOS menu bar system monitor.<br/>
  One click shows CPU, memory, disk, load, temperature, battery, network and the top processes.<br/>
  No dashboards, no charts to configure, no noise.
</p>

<p align="center">
  <a href="https://github.com/peixotomdb/Pulse/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/peixotomdb/Pulse?color=blueviolet&label=release"></a>
  <a href="https://github.com/peixotomdb/Pulse/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/peixotomdb/Pulse/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="macOS" src="https://img.shields.io/badge/macOS-11%2B%20%7C%20universal-000000?logo=apple&logoColor=white">
  <img alt="Tauri" src="https://img.shields.io/badge/Tauri-1.5-24C8D8?logo=tauri&logoColor=white">
  <img alt="Rust" src="https://img.shields.io/badge/Rust-stable-000000?logo=rust&logoColor=white">
  <a href="./LICENSE"><img alt="License" src="https://img.shields.io/badge/license-MIT-green"></a>
</p>

<p align="center">
  <img src="docs/screenshot.png" alt="Pulse popover: CPU, memory and disk gauges, CPU history with per-core bars, load, temperature and battery, network throughput and the top processes" width="440"/>
</p>

## Why

Activity Monitor is a whole window. iStat Menus is a subscription. Most of the time the question is simpler: is the machine busy, is the disk full, is something downloading. Pulse answers that in one click from the menu bar and gets out of the way when you click anywhere else.

- **Native and light.** A Rust binary reads the metrics; the popover is a small transparent webview with macOS vibrancy. No Electron, no Node runtime in the bundle, 1.6 MB download.
- **A number in the menu bar, if you want one.** Optional live CPU or memory percentage next to the icon, so the popover is for when you want the details.
- **Nothing leaves the machine.** No network requests, no telemetry, no account. The Tauri allowlist is restricted to the two window calls the popover needs.
- **Fits its content.** The window resizes itself to whatever is rendered, so opening Settings or the process list grows the popover instead of clipping it.
- **Open source, MIT.**

## Features

| Metric | What you see |
|:--|:--|
| CPU | Radial gauge, core count, a 40 second history sparkline and one bar per core |
| Memory | Gauge, used / total GB. Swap usage on hover |
| Disk | Gauge for the root volume, used / total GB |
| Load average | 1 minute value |
| Temperature | Hottest sensor, in °C or °F. Turns amber above 60 °C and red above 80 °C. `N/A` when the hardware exposes no sensor |
| Battery | Charge, charging or time left, health against the design capacity and cycle count on hover. Only on machines that have one |
| Network | Download and upload throughput, smoothed sparkline over 40 seconds, current rates |
| Top processes | The five heaviest by CPU or by memory, refreshed every 2 seconds. Collapsible |
| Uptime | In the header, next to the clock |

### Settings

<p align="center">
  <img src="docs/settings.png" alt="Pulse settings: menu bar value, temperature unit, accent colour and launch at login" width="440"/>
</p>

- **Menu bar**: icon only, or a live CPU or memory percentage next to it, updated every 2 seconds.
- **Temperature unit**: °C or °F.
- **Accent**: violet, sky, emerald, amber or rose. Every gauge, chart and bar follows it.
- **Launch at login**: registers a LaunchAgent for the app bundle, nothing else touches your login items.

Everything persists between launches.

### Keyboard shortcuts

With the popover open:

| Shortcut | Action |
|:--|:--|
| `⌘ ,` | Toggle Settings |
| `⌘ R` | Refresh now |
| `T` | Toggle °C / °F |
| `P` | Collapse or expand the process list |
| `Esc` | Hide the popover |
| `⌘ Q` | Quit Pulse |

## Install

Download the latest `.dmg` from the [releases page](https://github.com/peixotomdb/Pulse/releases/latest) and drag Pulse to Applications. The build is universal (Apple Silicon and Intel) and needs macOS 11 or newer.

The app is not notarized (there is no paid Apple Developer account behind this project), so the first launch may be blocked by Gatekeeper. Clear the quarantine flag once:

```bash
xattr -d com.apple.quarantine /Applications/Pulse.app
```

Pulse runs as a menu bar accessory: no Dock icon, no window until you click the tray icon. Quit from the popover, the tray menu or `⌘Q`.

## How it works

```
┌──────────────────────────┐   invoke('get_system_stats')   ┌──────────────────────────┐
│  React popover (Vite)    │ ─────────── every 500 ms ────▶ │  Rust (Tauri 1.5)        │
│  gauges, sparklines,     │                                │  stats.rs: sysinfo,      │
│  process list,           │ ◀──────── SystemStats JSON ─── │  battery, top processes  │
│  settings in localStorage│                                │  tray.rs: menu bar value │
│  autosizes the window    │   set_tray_mode, autostart ──▶ │  autostart.rs: login item│
└──────────────────────────┘                                └──────────────────────────┘
```

- `src-tauri/src/stats.rs` owns the `sysinfo` handles (`System`, `Networks`, `Components`, `Disks`) and the battery `Manager`. They are created once and refreshed on each call, so a 500 ms poll costs a few hundred microseconds. The process table is the one expensive refresh and is rebuilt every fourth poll. Network throughput is derived from the delta of cumulative byte counters between two polls.
- `src-tauri/src/tray.rs` runs a small thread that writes the CPU or memory percentage into the tray title every 2 seconds, when enabled.
- `src-tauri/src/autostart.rs` wraps the `auto-launch` crate to register the `.app` bundle as a LaunchAgent.
- `src-tauri/src/main.rs` registers the tray icon, positions the popover under it with `tauri-plugin-positioner`, applies `NSVisualEffectMaterial::Menu` vibrancy, and hides the window when it loses focus.
- `src/hooks/use-system-stats.ts` polls the command, keeps 80 samples of history (40 seconds), and applies exponential smoothing to the network series so bursts read as waves rather than spikes.
- `src/hooks/use-window-autosize.ts` watches the rendered content with a `ResizeObserver` and calls `appWindow.setSize` so the native window always matches it.

## Development

Requirements: macOS, Node 20+ with pnpm 10, Rust stable, Xcode Command Line Tools.

```bash
pnpm install
pnpm tauri dev        # hot reload for the frontend, recompiles Rust on change
pnpm check            # tsc, cargo fmt --check, cargo clippy -D warnings
pnpm tauri build      # universal .app and .dmg under src-tauri/target/release/bundle
```

Two environment variables help while developing, debug builds only:

| Variable | Effect |
|:--|:--|
| `PULSE_DEMO=1` | Serves plausible fake data (and made-up process names) instead of reading the machine |
| `PULSE_SHOW_ON_START=1` | Opens the popover at launch and keeps it open when it loses focus |

The README screenshots come from `pnpm screenshots`, which renders the popover in headless Chrome against the dev server with the same demo data, so no real process names ever end up in the repository.

```
src/
  App.tsx               layout, shortcuts, wiring
  components/           card, radial-gauge, core-bars, sparkline, progress-bar, battery-card, process-list, settings-panel, live-clock
  hooks/                use-system-stats, use-window-autosize, use-persisted-state, use-launch-at-login
  lib/                  types shared with Rust, accent palette, formatting
src-tauri/
  src/main.rs           tray icon, window, vibrancy, quit
  src/stats.rs          metric collection (sysinfo, battery, processes), demo data, tests
  src/tray.rs           live value in the menu bar
  src/autostart.rs      launch at login
  tauri.conf.json       window, allowlist, CSP, bundle
scripts/
  bump-version.mjs      keeps the three version fields in sync
  screenshots/          renders docs/screenshot.png and docs/settings.png
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the release flow.

## Releasing

Tags drive releases. `pnpm bump 1.2.0` writes the version to `package.json`, `Cargo.toml` and `tauri.conf.json`; push a matching `v1.2.0` tag and the [Release workflow](.github/workflows/release.yml) builds the universal `.dmg` on a macOS runner and publishes it. The workflow refuses a tag that does not match `tauri.conf.json`.

## Roadmap

Small things that still belong in a popover. No promises.

- GPU usage on Apple Silicon
- Per-process network usage
- A compact mode with the gauges only

## License

[MIT](./LICENSE) © 2025 Luís Peixoto
