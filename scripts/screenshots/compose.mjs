// Puts the popover capture on a dark desktop-like backdrop with a soft shadow.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const [,, input, out, scaleArg] = process.argv
const scale = Number(scaleArg || 2)
const data = readFileSync(input).toString('base64')
const html = `<!doctype html><html><body style="margin:0;background:transparent">
<div id="stage" style="display:inline-block;padding:56px 72px;background:radial-gradient(120% 90% at 50% 0%,#1d1b2a 0%,#0e0e13 55%,#08080b 100%);">
  <img src="data:image/png;base64,${data}" style="display:block;width:360px;border-radius:14px;box-shadow:0 30px 70px rgba(0,0,0,.65),0 0 0 1px rgba(255,255,255,.04)">
</div></body></html>`
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 600, height: 1200 }, deviceScaleFactor: scale })
await page.setContent(html)
await page.locator('#stage').screenshot({ path: out })
await browser.close()
console.log('composed', out)
