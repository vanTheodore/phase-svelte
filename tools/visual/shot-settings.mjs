// Open Settings from the in-game GameMenu and capture the modal (nav + tabs).
import fs from "node:fs";
import path from "node:path";
import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";

const OUT = path.resolve("tools/visual/shots");
fs.mkdirSync(OUT, { recursive: true });

const exec = await chromium.executablePath();
const browser = await pw.launch({
  executablePath: exec,
  headless: true,
  args: chromium.args,
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" },
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
await page.waitForTimeout(2000);
const play = page.locator("button", { hasText: "Play vs AI" }).first();
if (await play.isVisible().catch(() => false)) await play.click();
await page.waitForTimeout(2500);
const keep = page.getByRole("button", { name: /keep hand/i }).first();
if (await keep.isVisible().catch(() => false)) {
  await keep.click().catch(() => {});
  await page.waitForTimeout(1200);
}

// open GameMenu → Settings
await page.locator("[data-game-menu-anchor] button").first().click();
await page.waitForTimeout(400);
await page.getByRole("button", { name: "Settings", exact: true }).click();
await page.waitForTimeout(500);

const probe = await page.evaluate(() => {
  const r = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)];
  };
  const dialog = document.querySelector('[role="dialog"]');
  return {
    dialog: r('[role="dialog"]'),
    backdrop: r('[role="presentation"] > button'),
    navCount: document.querySelectorAll("aside button").length,
    navLabels: [...document.querySelectorAll("aside button")].map((b) => b.textContent.trim()),
    sections: [...document.querySelectorAll('[role="dialog"] h3')].map((h) => h.textContent.trim()),
    groupLabels: [...document.querySelectorAll('[role="dialog"] p')].slice(0, 8).map((p) => p.textContent.trim().slice(0, 40)),
    langButtons: document.querySelectorAll('[aria-pressed]').length,
    flags: document.querySelectorAll('[aria-pressed] svg').length,
    hasReset: [...document.querySelectorAll("button")].some((b) => /reset/i.test(b.textContent)),
    overflowY: (() => {
      const body = dialog?.querySelector(".thin-scrollbar");
      return body ? getComputedStyle(body).overflowY : null;
    })(),
  };
});
console.log("PROBE:", JSON.stringify(probe, null, 2));
await page.screenshot({ path: path.join(OUT, "svelte-settings.png") });

// combat tab (pacing sliders)
await page.getByRole("button", { name: /pacing/i }).click().catch(async () => {
  await page.locator("aside button", { hasText: /combat/i }).first().click().catch(() => {});
});
await page.waitForTimeout(300);
const pacing = await page.evaluate(() => ({
  sliders: document.querySelectorAll('input[type="range"]').length,
  sectionTitle: document.querySelector('[role="dialog"] h3')?.textContent?.trim(),
  resetSection: [...document.querySelectorAll("button")].some((b) => /reset/i.test(b.textContent)),
}));
console.log("PACING:", JSON.stringify(pacing));
await page.screenshot({ path: path.join(OUT, "svelte-settings-combat.png") });

// audio tab (volumes + theme)
await page.locator("aside button", { hasText: /audio/i }).first().click().catch(() => {});
await page.waitForTimeout(300);
const audio = await page.evaluate(() => ({
  sliders: document.querySelectorAll('input[type="range"]').length,
  sections: [...document.querySelectorAll('[role="dialog"] h3')].map((h) => h.textContent.trim()),
  themeTrigger: [...document.querySelectorAll('[role="listbox"]')].length,
}));
console.log("AUDIO:", JSON.stringify(audio));
await page.screenshot({ path: path.join(OUT, "svelte-settings-audio.png") });

// data tab
await page.locator("aside button", { hasText: /^data$/i }).first().click().catch(() => {});
await page.waitForTimeout(300);
const data = await page.evaluate(() => ({
  sections: [...document.querySelectorAll('[role="dialog"] h3')].map((h) => h.textContent.trim()),
  fileInput: !!document.querySelector('input[type="file"]'),
  telemetry: document.body.textContent.includes("telemetry") || document.body.textContent.includes("Telemetry"),
}));
console.log("DATA:", JSON.stringify(data));
await page.screenshot({ path: path.join(OUT, "svelte-settings-data.png") });

// i18n: gameplay tab → switch to Español → nav + title flip
await page.locator("aside button", { hasText: /gameplay/i }).first().click().catch(() => {});
await page.waitForTimeout(250);
const es = page.locator('[aria-label="Español"]').first();
if (await es.count()) {
  await es.click();
  await page.waitForTimeout(400);
  const title = await page.locator('[role="dialog"] h2').first().textContent();
  const firstTab = await page.evaluate(() => document.querySelector("aside button")?.textContent?.trim());
  const lang = await page.evaluate(() => document.documentElement.lang);
  console.log("ES:", JSON.stringify({ title, firstTab, lang }));
  await page.screenshot({ path: path.join(OUT, "svelte-settings-es.png") });
  // back to English for a clean state
  const en = page.locator('[aria-label="English"]').first();
  if (await en.count()) await en.click();
}

// close via backdrop/X → confirm dialog opens for Reset then cancel
const closeBtn = page.locator('[role="dialog"] button[aria-label^="Close"]').first();
console.log("close aria:", await closeBtn.getAttribute("aria-label").catch(() => null));

await browser.close();
