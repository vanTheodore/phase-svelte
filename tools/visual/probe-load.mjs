import { readFile } from "node:fs/promises";
import chromium from "@sparticuz/chromium";
import { chromium as playwright } from "playwright-core";
const exe = await chromium.executablePath();
const browser = await playwright.launch({ executablePath: exe, args: chromium.args, headless: true, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
for (const [name, base] of [["REACT", "http://127.0.0.1:5180"], ["SVELTE", "http://127.0.0.1:5173"]]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/deck-builder?create=1&returnTo=%2Fmy-decks`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const btns = [...document.querySelectorAll("button")];
    const load = btns.find((b) => b.textContent.trim().startsWith("Load deck"));
    if (!load) return { found: false };
    const r = load.getBoundingClientRect();
    return { found: true, width: Math.round(r.width), minw: getComputedStyle(load.parentElement).minWidth, text: load.textContent.trim() };
  });
  console.log(name, JSON.stringify(info));
  await ctx.close();
}
await browser.close();
