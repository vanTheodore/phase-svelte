// drive-setup.mjs — interaction checks for /setup: format switch updates the
// chip + config, Bo3 stays disabled (no WASM ceiling), Start stays disabled
// without a deck. CDP screenshots (Playwright screenshot hangs on animations).
import fs from "node:fs"
import { chromium as pw } from "playwright-core"
import chromium from "@sparticuz/chromium"

const exec = await chromium.executablePath()
const browser = await pw.launch({
  executablePath: exec,
  headless: true,
  args: chromium.args,
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" },
})

async function cdpShot(page, path) {
  const cdp = await page.context().newCDPSession(page)
  { const { data } = await cdp.send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(path, Buffer.from(data, "base64")) }
  await cdp.detach()
}

const out = {}
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })

for (const [name, port] of [["svelte", 5173], ["react", 5180]]) {
  await page.goto(`http://127.0.0.1:${port}/setup`, { waitUntil: "networkidle", timeout: 45000 }).catch(() => {})
  await page.waitForTimeout(name === "react" ? 2500 : 1200)

  // Open the format picker and choose Standard.
  await page.locator('button[aria-haspopup="dialog"]').click()
  await page.waitForTimeout(400)
  await page.locator("button", { hasText: /^Standard/ }).first().click()
  await page.waitForTimeout(600)

  const facts = await page.evaluate(() => {
    const txt = (sel) => (document.querySelector(sel)?.textContent ?? "").trim()
    const life = [...document.querySelectorAll("label")].find((l) => /Starting Life/.test(l.textContent))
    const cta = [...document.querySelectorAll("button")].find((b) => /Start Match/.test(b.textContent))
    const bo3 = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "BO3")
    const lifeInput = life?.querySelector("input")
    return {
      chip: txt('button[aria-haspopup="dialog"]').replace(/\s+/g, " "),
      startingLife: lifeInput ? lifeInput.value : null,
      lifeRowVisible: Boolean(life),
      ctaDisabled: cta ? cta.disabled ?? cta.getAttribute("aria-disabled") : null,
      bo3Disabled: bo3 ? bo3.disabled ?? bo3.getAttribute("aria-disabled") : null,
      aiHeading: [...document.querySelectorAll("main div, main span")].map((e) => e.textContent.trim()).find((t) => /^AI Opponent/.test(t)) ?? null,
      warnings: [...document.querySelectorAll("div.rounded-lg")].map((d) => d.textContent.trim()).filter((t) => t.length > 20).slice(0, 5),
    }
  })
  out[name] = facts
  await cdpShot(page, `tools/visual/shots/${name}-setup-standard.png`)

  // BO3 click attempt (must stay disabled / not switch).
  const bo3 = page.locator("button", { hasText: /^BO3$/ }).first()
  if ((await bo3.count()) > 0) {
    await bo3.click({ force: true }).catch(() => {})
    await page.waitForTimeout(300)
    out[name].bo3AfterClick = await page.evaluate(() => {
      const active = [...document.querySelectorAll("button")].find((b) => /BO1|BO3/.test(b.textContent) && /bg-indigo-600/.test(b.className))
      return active ? active.textContent.trim() : null
    })
  }
}

console.log(JSON.stringify(out, null, 1))
await browser.close()
