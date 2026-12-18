// shot-draftlanding.mjs — secondary-route check: Rail → /draft renders the
// DraftLandingPage port on Svelte; React :5180 for the visual reference.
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

async function railDraft(page) {
  // React rail items are <Link> anchors; the Svelte port renders <button>s.
  const anchor = page.locator('nav[aria-label="Primary navigation"] a', { hasText: "Draft" })
  if ((await anchor.count()) > 0) {
    await anchor.first().click()
  } else {
    await page.locator('nav[aria-label="Primary navigation"] button', { hasText: "Draft" }).first().click()
  }
}

async function draftFacts(page) {
  return page.evaluate(() => {
    const txt = (sel) => (document.querySelector(sel)?.textContent ?? "").trim()
    const tiles = [...document.querySelectorAll("main button.group")].map((b) =>
      (b.querySelector("h2")?.textContent ?? "").trim(),
    )
    return {
      url: location.pathname + location.search,
      eyebrow: txt(".menu-kicker"),
      title: txt("main h1"),
      description: txt("main h1 + p, main h1 ~ p"),
      startNew: [...document.querySelectorAll("main h2")].map((h) => h.textContent.trim()).slice(0, 8),
      tiles,
      activeNav: document.querySelector('nav[aria-label="Primary navigation"] [aria-current="page"]')
        ?.textContent?.trim() ?? null,
    }
  })
}

const results = {}

// ── Svelte ──────────────────────────────────────────────────────────────
{
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
  await page.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle", timeout: 45000 }).catch(() => {})
  await page.waitForTimeout(1500)
  await railDraft(page)
  await page.waitForTimeout(900)
  results.svelteNav = await draftFacts(page)
  await cdpShot(page, "tools/visual/shots/svelte-draft.png")

  // Logo → home again (router push).
  await page.locator('nav[aria-label="Primary navigation"] button[aria-label="Home"]').click()
  await page.waitForTimeout(600)
  results.svelteBack = await page.evaluate(() => ({
    url: location.pathname,
    hasDashboard: Boolean(document.querySelector("main img[alt='phase.rs']")),
  }))

  // Deep link (fresh document at /draft — no client-side nav).
  await page.goto("http://127.0.0.1:5173/draft", { waitUntil: "networkidle", timeout: 45000 }).catch(() => {})
  await page.waitForTimeout(900)
  results.svelteDeepLink = await draftFacts(page)
  await page.close()
}

// ── React reference ─────────────────────────────────────────────────────
{
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
  await page.goto("http://127.0.0.1:5180/", { waitUntil: "networkidle", timeout: 45000 }).catch(() => {})
  await page.waitForTimeout(2500)
  await railDraft(page).catch(() => {})
  await page.waitForTimeout(1200)
  results.react = await draftFacts(page)
  await cdpShot(page, "tools/visual/shots/react-draft.png")
  await page.close()
}

console.log(JSON.stringify(results, null, 1))
await browser.close()
