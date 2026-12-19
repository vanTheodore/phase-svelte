import fs from "node:fs"
import { chromium as pw } from "playwright-core"
import chromium from "@sparticuz/chromium"
const exec = await chromium.executablePath()
const browser = await pw.launch({ executablePath: exec, headless: true, args: chromium.args, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } })
const out = {}
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
for (const [name, port] of [["svelte", 5173], ["react", 5180]]) {
  await page.goto(`http://127.0.0.1:${port}/setup`, { waitUntil: "networkidle", timeout: 45000 }).catch(() => {})
  await page.waitForTimeout(name === "react" ? 2500 : 1200)
  const slider = page.locator('input[type="range"]').first()
  if ((await slider.count()) > 0) {
    await slider.evaluate((el) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set
      setter.call(el, "4")
      el.dispatchEvent(new Event("input", { bubbles: true }))
      el.dispatchEvent(new Event("change", { bubbles: true }))
    })
    await page.waitForTimeout(500)
  }
  out[name] = await page.evaluate(() => {
    const all = [...document.querySelectorAll("main div, main span, main button")].map((e) => e.textContent.trim())
    return {
      playersLabel: [...document.querySelectorAll("label")].find((l) => /Players/.test(l.textContent))?.textContent.trim().replace(/\s+/g, " ") ?? null,
      aiHeading: all.find((t) => /^AI Opponents \(/.test(t)) ?? all.find((t) => /^AI Opponent/.test(t)) ?? null,
      seatSummaries: [...document.querySelectorAll("main button")].map((b) => b.textContent.trim()).filter((t) => /^Opponent \d/.test(t)),
      cta: [...document.querySelectorAll("button")].find((b) => /Start Match/.test(b.textContent))?.textContent.trim() ?? null,
      ctaDisabled: [...document.querySelectorAll("button")].find((b) => /Start Match/.test(b.textContent))?.disabled ?? null,
      bo3Disabled: [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "BO3")?.disabled ?? null,
      chevrons: [...document.querySelectorAll("main button svg")].length,
    }
  })
  const cdp = await page.context().newCDPSession(page)
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" })
  fs.writeFileSync(`tools/visual/shots/${name}-setup-4p.png`, Buffer.from(data, "base64"))
  await cdp.detach()
}
console.log(JSON.stringify(out, null, 1))
await browser.close()
