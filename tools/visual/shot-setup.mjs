// shot-setup.mjs — secondary-route check: Rail → /setup renders the
// GameSetupPage port on Svelte; React :5180 for the visual reference.
// Screenshots via CDP (Page.captureScreenshot — Playwright's screenshot
// hangs on this app's infinite CSS animations).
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
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" })
  fs.writeFileSync(path, Buffer.from(data, "base64"))
  await cdp.detach()
}

async function railPlay(page) {
  // React rail items are <Link> anchors; the Svelte port renders <button>s.
  const anchor = page.locator('nav[aria-label="Primary navigation"] a', { hasText: "Play" })
  if ((await anchor.count()) > 0) {
    await anchor.first().click()
  } else {
    await page.locator('nav[aria-label="Primary navigation"] button', { hasText: "Play" }).first().click()
  }
}

async function setupFacts(page) {
  return page.evaluate(() => {
    const txt = (sel) => (document.querySelector(sel)?.textContent ?? "").trim()
    const all = (sel) => [...document.querySelectorAll(sel)].map((e) => e.textContent.trim())
    const warnBoxes = [...document.querySelectorAll("div.rounded-lg")].map((d) => d.textContent.trim()).filter((t) => t.length > 12)
    const cta = [...document.querySelectorAll("button")].find((b) => /Start Match/.test(b.textContent))
    return {
      url: location.pathname + location.search,
      eyebrow: txt(".menu-kicker"),
      title: txt("main h1, .menu-display"),
      formatChip: txt('button[aria-haspopup="dialog"]'),
      formatChipAria: document.querySelector('button[aria-haspopup="dialog"]')?.getAttribute("aria-label") ?? null,
      cta: cta ? cta.textContent.trim() : null,
      ctaDisabled: cta ? cta.disabled ?? cta.getAttribute("aria-disabled") : null,
      aiHeading: all("main span, main div").find((t) => /^AI Opponent/.test(t)) ?? null,
      warnings: warnBoxes.slice(0, 6),
      emptyState: all("main div").find((t) => /No decks match this filter/.test(t)) ?? null,
      configLabels: all("main label span.text-xs").slice(0, 8),
      deckPreview: txt("main p.text-slate-500"),
      activeNav: document.querySelector('nav[aria-label="Primary navigation"] [aria-current="page"]')
        ?.textContent?.trim() ?? null,
      bodyScrollW: document.documentElement.scrollWidth,
    }
  })
}

const results = {}

// ── Svelte ──────────────────────────────────────────────────────────────
{
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
  await page.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle", timeout: 45000 }).catch(() => {})
  await page.waitForTimeout(1500)
  await railPlay(page)
  await page.waitForTimeout(900)
  results.svelteNav = await setupFacts(page)
  await cdpShot(page, "tools/visual/shots/svelte-setup.png")

  // Deep link (fresh document at /setup).
  await page.goto("http://127.0.0.1:5173/setup", { waitUntil: "networkidle", timeout: 45000 }).catch(() => {})
  await page.waitForTimeout(900)
  results.svelteDeepLink = await setupFacts(page)

  // Format picker modal (open + shot).
  await page.locator('button[aria-haspopup="dialog"]').click()
  await page.waitForTimeout(500)
  results.svelteModal = await page.evaluate(() => ({
    open: Boolean(document.querySelector('[role="dialog"], .fixed.inset-0')),
    cards: [...document.querySelectorAll("button")].filter((b) => /^(Standard|Commander|Pioneer|Modern|Legacy|Vintage|Pauper|Historic|Brawl|Archenemy|Planechase|Horde|Two-Headed Giant)/.test(b.textContent.trim())).length,
  }))
  await cdpShot(page, "tools/visual/shots/svelte-setup-picker.png")
  await page.close()
}

// ── React reference ─────────────────────────────────────────────────────
{
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
  await page.goto("http://127.0.0.1:5180/", { waitUntil: "networkidle", timeout: 45000 }).catch(() => {})
  await page.waitForTimeout(2500)
  await railPlay(page).catch(() => {})
  await page.waitForTimeout(2000)
  results.react = await setupFacts(page)
  await cdpShot(page, "tools/visual/shots/react-setup.png")

  await page.locator('button[aria-haspopup="dialog"]').click().catch(() => {})
  await page.waitForTimeout(600)
  results.reactModal = await page.evaluate(() => ({
    open: Boolean(document.querySelector('[role="dialog"], .fixed.inset-0')),
    cards: [...document.querySelectorAll("button")].filter((b) => /^(Standard|Commander|Pioneer|Modern|Legacy|Vintage|Pauper|Historic|Brawl|Archenemy|Planechase|Horde|Two-Headed Giant)/.test(b.textContent.trim())).length,
  }))
  await cdpShot(page, "tools/visual/shots/react-setup-picker.png")
  await page.close()
}

console.log(JSON.stringify(results, null, 1))
await browser.close()
