// Renders the Pulse popover in headless Chrome against the Vite dev server with
// a mocked Tauri IPC returning demo data, then composes the README screenshot.
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')

const OUT = process.argv[2] || '/tmp/pulse-shot.png'
const TICKS = Number(process.argv[3] || 90)
const ACCENT = process.argv[4] || 'violet'
const SETTINGS = process.argv[5] === 'settings'

const demo = `
(() => {
  let t = 0
  const wave = (t, period, phase) => Math.sin((t / period + phase) * Math.PI * 2)
  const p = (name, cpu_percent, memory_mb, pid) => ({ pid, name, cpu_percent, memory_mb })
  function stats() {
    t += 1
    const cpu = 34 + 12 * wave(t, 23, 0.1) + 6 * wave(t, 7, 0.6)
    const cores = Array.from({ length: 10 }, (_, i) => Math.min(97, Math.max(3, cpu + 25 * wave(t, 11 + i, i * 0.37))))
    const down = 1800 + 1400 * Math.max(0, wave(t, 17, 0.3)) + 300 * Math.abs(wave(t, 5, 0))
    const up = 240 + 180 * Math.abs(wave(t, 13, 0.8))
    return {
      cpu_percent: Math.min(100, Math.max(0, cpu)), cpu_cores: cores,
      memory_used_gb: 11.4 + 0.3 * wave(t, 40, 0), memory_total_gb: 16,
      swap_used_gb: 0.6, swap_total_gb: 2,
      disk_used_gb: 312.8, disk_total_gb: 494.4,
      net_down_kbps: down, net_up_kbps: up,
      temperature_c: 52 + 4 * wave(t, 30, 0.2),
      load_avg_one: 2.41 + 0.4 * wave(t, 25, 0.5),
      uptime_secs: 3 * 86400 + 4 * 3600 + 17 * 60,
      battery: { percent: 78, state: 'discharging', minutes_remaining: 312, health_percent: 94, cycle_count: 187 },
      top_cpu: [p('Xcode', 48.2 + 6 * wave(t, 9, 0), 2960, 4821), p('Safari', 21.7 + 4 * wave(t, 6, 0.4), 1840, 1203), p('Docker', 12.4, 1120, 2390), p('Spotify', 6.8, 410, 3015), p('Terminal', 2.1, 96, 3344)],
      top_memory: [p('Xcode', 48.2, 2960, 4821), p('Safari', 21.7, 1840, 1203), p('Docker', 12.4, 1120, 2390), p('Figma', 1.3, 980, 2771), p('Spotify', 6.8, 410, 3015)],
    }
  }
  window.__TAURI_METADATA__ = { __windows: [{ label: 'main' }], __currentWindow: { label: 'main' } }
  window.__TAURI_IPC__ = (msg) => {
    const reply = (id, value) => { const fn = window['_' + id]; if (typeof fn === 'function') fn(value) }
    let result = null
    if (msg.cmd === 'get_system_stats') result = stats()
    else if (msg.cmd === 'get_launch_at_login') result = true
    setTimeout(() => reply(msg.callback, result), 0)
  }
})()
`

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 360, height: 900 }, deviceScaleFactor: 3 })
await page.addInitScript(demo)
await page.addInitScript((accent) => { localStorage.setItem('processes-open', 'true'); localStorage.setItem('accent-color', JSON.stringify(accent)); localStorage.setItem('tray-mode', '"cpu"') }, ACCENT)
await page.addStyleTag !== undefined
await page.goto('http://localhost:1420/', { waitUntil: 'networkidle' })
// Frosted look of NSVisualEffectMaterial::Menu over a dark desktop.
await page.addStyleTag({ content: `
  html { background: transparent !important; border: none !important; }
  body { background: linear-gradient(180deg, rgba(38,38,44,0.96), rgba(24,24,28,0.97)) !important; border-radius: 14px; border: 1px solid rgba(255,255,255,0.08); box-sizing: border-box; }
  * { animation-play-state: paused !important; }
` })
await page.waitForTimeout(TICKS * 500 + 800)
await page.waitForSelector('text=Xcode')
if (SETTINGS) { await page.click('button[title^="Settings"]'); await page.waitForSelector('text=Launch at login'); await page.waitForTimeout(400) }
const box = await page.locator('#root > div').boundingBox()
const clip = { x: 0, y: 0, width: 360, height: Math.ceil(box.y + box.height + 10) }
await page.setViewportSize({ width: 360, height: clip.height })
await page.addStyleTag({ content: `html, body { height: ${clip.height}px !important; }` })
await page.waitForTimeout(300)
await page.screenshot({ path: OUT, omitBackground: true, clip })
await browser.close()
console.log('saved', OUT, clip.height)
