#!/usr/bin/env bash
# Regenerates docs/screenshot.png and docs/settings.png.
#
# Renders the popover in headless Chrome against the Vite dev server with the
# Tauri IPC mocked and demo data (the same numbers as PULSE_DEMO=1), so the
# pictures never contain real process names. Needs Google Chrome installed.
#
#   pnpm dev            # in another terminal
#   pnpm screenshots
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
node scripts/screenshots/render.mjs "$tmp/popover.png" 86 violet
node scripts/screenshots/compose.mjs "$tmp/popover.png" docs/screenshot.png 2
node scripts/screenshots/render.mjs "$tmp/settings.png" 86 emerald settings
node scripts/screenshots/compose.mjs "$tmp/settings.png" docs/settings.png 2
rm -rf "$tmp"
