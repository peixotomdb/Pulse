<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="docs/logo-light.jpg">
    <img src="docs/logo-dark.jpg" alt="Pulse" width="320">
  </picture>
</p>

<h3 align="center"><em>Your system. At a glance.</em></h3>

<p align="center">
  A small macOS menu bar system monitor.<br/>
  One click shows CPU, memory, disk, load, temperature and network. No dashboards, no charts to configure, no noise.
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
  <img src="docs/screenshot.png" alt="Pulse popover: CPU, memory and disk gauges, CPU history, load and temperature, memory and disk usage, network throughput" width="420"/>
</p>

## Why

Activity Monitor is a whole window. iStat Menus is a subscription. Most of the time the question is simpler: is the machine busy, is the disk full, is something downloading. Pulse answers that in one click from the menu bar and gets out of the way when you click anywhere else.

- **Native and light.** A Rust binary reads the metrics; the popover is a small transparent webview with macOS vibrancy. No Electron, no Node runtime in the bundle.
- **Nothing leaves the machine.** No network requests, no telemetry, no account. The Tauri allowlist is restricted to the two window calls the popover needs.
- **Fits its content.** The window resizes itself to whatever is rendered, so opening Settings grows the popover instead of clipping it.
- **Open source, MIT.**

## Features

| Metric | What you see |
|:--|:--|
| CPU | Radial gauge, plus a 40 second history sparkline |
| Memory | Gauge, used / total GB, usage bar |
| Disk | Gauge for the root volume, used / total GB, usage bar |
| Load average | 1 minute value |
| Temperature | Hottest sensor, in °C or °F. Turns amber above 60 °C and red above 80 °C. `N/A` when the hardware exposes no sensor |
| Network | Download and upload throughput, smoothed sparkline over 40 seconds, current rates |

Settings persist between launches: temperature unit and one of five accent colours (violet, sky, emerald, amber, rose).

### Keyboard shortcuts

With the popover open:

| Shortcut | Action |
|:--|:--|
| `⌘ ,` | Toggle Settings |
| `⌘ R` | Refresh now |
| `T` | Toggle °C / °F |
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
│  gauges, sparklines,     │                                │  stats.rs: sysinfo       │
│  settings in localStorage│ ◀──────── SystemStats JSON ─── │  main.rs: tray, window,  │
│  autosizes the window    │                                │  vibrancy, quit          │
└──────────────────────────┘                                └──────────────────────────┘
```

- `src-tauri/src/stats.rs` owns the `sysinfo` handles (`System`, `Networks`, `Components`, `Disks`). They are created once and refreshed on each call, so a 500 ms poll costs a few hundred microseconds. Network throughput is derived from the delta of cumulative byte counters between two polls.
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

```
src/
  App.tsx               layout, shortcuts, wiring
  components/           card, radial-gauge, sparkline, progress-bar, usage-card, settings-panel, live-clock
  hooks/                use-system-stats, use-window-autosize, use-persisted-state
  lib/                  types shared with Rust, accent palette, formatting
src-tauri/
  src/main.rs           tray, window, vibrancy, quit
  src/stats.rs          metric collection (sysinfo) and its tests
  tauri.conf.json       window, allowlist, CSP, bundle
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the release flow.

## Releasing

Tags drive releases. `pnpm bump 1.2.0` writes the version to `package.json`, `Cargo.toml` and `tauri.conf.json`; push a matching `v1.2.0` tag and the [Release workflow](.github/workflows/release.yml) builds the universal `.dmg` on a macOS runner and publishes it. The workflow refuses a tag that does not match `tauri.conf.json`.

## Roadmap

Small things that still belong in a popover. No promises.

- Per-core CPU breakdown
- Battery health and cycle count
- GPU usage on Apple Silicon
- Launch at login toggle

## License

[MIT](./LICENSE) © 2025 Luís Peixoto
