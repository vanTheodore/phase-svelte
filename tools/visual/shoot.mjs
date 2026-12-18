/**
 * Side-by-side capture of the React client (localhost:5180) and the Svelte
 * port (localhost:5173) with @sparticuz/chromium + playwright-core.
 *
 * Usage: node shoot.mjs
 * Output: shots/*.png
 */
import { mkdirSync } from "node:fs";
import chromium from "@sparticuz/chromium";
import { chromium as pw } from "playwright-core";

const REACT = "http://localhost:5180";
const SVELTE = "http://localhost:5173";
const OUT = new URL("./shots/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const LD = "/tmp/al2023/lib";

async function withPage(fn) {
  const browser = await pw.launch({
    executablePath: await chromium.executablePath(),
    args: chromium.args,
    headless: true,
    env: { ...process.env, LD_LIBRARY_PATH: LD },
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 1600, height: 1000 },
      reducedMotion: "reduce",
      locale: "en-US",
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => console.log("  [pageerror]", String(e).slice(0, 200)));
    page.on("requestfailed", (r) =>
      console.log("  [reqfail]", r.url().slice(0, 120), r.failure()?.errorText),
    );
    await fn(page);
  } finally {
    await browser.close();
  }
}

async function settle(page, ms = 1500) {
  await page.waitForLoadState("load").catch(() => {});
  await page.waitForTimeout(ms);
}

async function shot(page, name) {
  const path = `${OUT}${name}.png`;
  try {
    await page.screenshot({ path, timeout: 12000 });
    console.log("saved", path);
  } catch (e) {
    console.log("SHOT FAILED", name, String(e).split("\n")[0]);
  }
}

await withPage(async (page) => {
  // ── React menu ──
  console.log("react menu…");
  await page.goto(`${REACT}/`, { waitUntil: "load", timeout: 30000 });
  await settle(page, 2500);
  await shot(page, "react-menu");

  // ── React setup route (nav "Play" target in React) ──
  console.log("react setup…");
  await page.goto(`${REACT}/setup`, { waitUntil: "load", timeout: 30000 }).catch(() => {});
  await settle(page, 2500);
  await shot(page, "react-setup");
});

await withPage(async (page) => {
  // ── Svelte menu ──
  console.log("svelte menu…");
  await page.goto(`${SVELTE}/`, { waitUntil: "load", timeout: 30000 });
  await settle(page, 2500);
  await shot(page, "svelte-menu");

  // ── Svelte game (Play tile starts the demo table) ──
  console.log("svelte game…");
  const playTile = page.locator("main button", { hasText: "Play" }).first();
  await playTile.click({ timeout: 10000 });
  await settle(page, 3500);
  await shot(page, "svelte-game");
});

console.log("done");
