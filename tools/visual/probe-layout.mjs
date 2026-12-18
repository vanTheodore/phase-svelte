// probe-layout.mjs — ¿por qué el bottom-bar se desplaza ~120px a la izquierda?
import { chromium as pwChromium } from "playwright-core"
import chromium from "@sparticuz/chromium"
const exec = await chromium.executablePath()
const browser = await pwChromium.launch({ executablePath: exec, headless: true, args: chromium.args, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } })
const page = await browser.newPage({ viewport: { width: 1600, height: 800 } })
await page.addInitScript(() => {
  const prefs = { language: "en", reducedMotion: false, themeVariant: "night", accentColor: "indigo", vfxQuality: "full", vfxColor: "auto", showCombatLine: true, showFloatingNumbers: false, showActionLog: true, cardBack: "phase", sleevePattern: "phase-sigil", sleeveFinish: "matte", boardTexture: "none", backgroundVariant: "night", seatPosition: "bottom", autoPassPriority: false, confirmNonLandDrop: false, playSound: true, enableGpuEffects: true, showOpponentZoneRail: false }
  try { localStorage.setItem("phase-preferences", JSON.stringify({ version: 42, prefs })) } catch {}
})
await page.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle", timeout: 45000 }).catch(() => {})
await page.waitForTimeout(2000)
const playTile = page.locator("button", { hasText: "Play vs AI" }).first()
if (await playTile.isVisible().catch(() => false)) await playTile.click()
await page.waitForTimeout(2500)
const keep = page.getByRole("button", { name: /keep hand/i }).first()
if (await keep.isVisible().catch(() => false)) { await keep.click().catch(() => {}); await page.waitForTimeout(1500) }
const info = await page.evaluate(() => {
  const r = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] }
  const root = document.querySelector('[data-screen="game"]') || document.querySelector("main") || document.body
  const kids = [...root.children].map((el) => ({ cls: (el.className || el.tagName).toString().slice(0, 40), rect: r(el) }))
  const bottom = document.querySelector(".bottom-bar")
  const barKids = bottom ? [...bottom.children].map((el) => ({ cls: (el.className || "").toString().slice(0, 30), rect: r(el) })) : []
  return {
    scroll: [window.scrollX, window.scrollY],
    docScrollW: document.documentElement.scrollWidth,
    rootTag: root.tagName + "." + (root.className || "").toString().slice(0, 60),
    rootDisplay: getComputedStyle(root).display,
    rootFlexDir: getComputedStyle(root).flexDirection,
    kids,
    bottomRect: bottom ? r(bottom) : null,
    barKids,
    gameView: (() => { const gv = document.querySelector(".game-view"); return gv ? { rect: r(gv), display: getComputedStyle(gv).display, dir: getComputedStyle(gv).flexDirection } : null })(),
    combatLine: (() => { const cl = document.querySelector(".combat-line"); return cl ? { rect: r(cl), flex: getComputedStyle(cl).flex, w: getComputedStyle(cl).width } : null })(),
  }
})
console.log(JSON.stringify(info, null, 1))
await browser.close()
