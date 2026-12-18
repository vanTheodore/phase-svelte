// Menu i18n check: EN (default) + ES (via seeded phase-preferences).
import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve("tools/visual/shots");
fs.mkdirSync(OUT, { recursive: true });

const exec = await chromium.executablePath();
const browser = await pw.launch({
  executablePath: exec,
  headless: true,
  args: chromium.args,
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" },
});

async function shoot(url, storage, file) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((s) => {
    if (s) localStorage.setItem("phase-preferences", JSON.stringify(s));
  }, storage);
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle", timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const lang = await page.evaluate(() => document.documentElement.lang || document.querySelector("[lang]")?.getAttribute("lang"));
  const tagline = await page.evaluate(() => document.querySelector("p.mt-3")?.textContent?.trim() ?? "n/a");
  await page.screenshot({ path: path.join(OUT, file) });
  console.log(file, "| lang:", lang, "| tagline:", tagline.slice(0, 70));
  await ctx.close();
}

await shoot("http://127.0.0.1:5173/", null, "svelte-menu-en.png");
await shoot("http://127.0.0.1:5173/", { state: { language: "es" }, version: 42 }, "svelte-menu-es.png");
await browser.close();
