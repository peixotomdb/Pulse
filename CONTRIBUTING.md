# Contributing

Thanks for taking a look. Pulse is small on purpose, so the bar for new features is "does it belong in a one-click menu bar popover". Fixes, polish and performance work are always welcome.

## Dev setup

- macOS 11 or newer
- Node 20+ and pnpm 10 (`corepack enable`)
- Rust stable (`rustup`), plus the Xcode Command Line Tools (`xcode-select --install`)

```bash
pnpm install
pnpm tauri dev      # Vite with hot reload + the Rust app, popover opens from the tray icon
PULSE_DEMO=1 PULSE_SHOW_ON_START=1 pnpm tauri dev   # fake data, popover open at launch
```

## Checks

CI runs exactly this. Run it before opening a pull request:

```bash
pnpm check          # tsc --noEmit, cargo fmt --check, cargo clippy -D warnings
cd src-tauri && cargo test
```

## Layout

| Path | What lives there |
|:--|:--|
| `src-tauri/src/stats.rs` | Metric collection with `sysinfo` and `starship-battery`, the demo data, the tests. The only place that reads the OS. |
| `src-tauri/src/tray.rs` | The live CPU or memory value in the menu bar. |
| `src-tauri/src/autostart.rs` | Launch at login through a LaunchAgent. |
| `src-tauri/src/main.rs` | Tray icon, popover window, vibrancy, `quit` command. |
| `src/hooks/` | Polling (`use-system-stats`), window autosize, persisted settings, login item. |
| `src/components/` | Presentational pieces: gauges, core bars, sparkline, battery card, process list, settings panel. |
| `src/lib/` | Types shared with Rust, accent palette, formatting helpers. |
| `scripts/screenshots/` | Regenerates the README images from demo data (`pnpm screenshots`, needs Chrome and `pnpm dev` running). |

## Commits and releases

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `chore:`, `docs:`). Releases are cut from tags:

```bash
pnpm bump 1.2.0                       # package.json, Cargo.toml, tauri.conf.json
git commit -am "chore(release): v1.2.0"
git tag v1.2.0 && git push origin main v1.2.0
```

The `Release` workflow builds a universal `.dmg` and attaches it to a GitHub release. It refuses a tag that does not match the version in `tauri.conf.json`.
