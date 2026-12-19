import chromium from "@sparticuz/chromium";
import { chromium as playwright } from "playwright-core";
const exe = await chromium.executablePath();
const browser = await playwright.launch({ executablePath: exe, args: chromium.args, headless: true, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
const out = {};
for (const [key, base] of [["react", "http://127.0.0.1:5180"], ["svelte", "http://127.0.0.1:5173"]]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/deck-builder?deck=4c%20Control&returnTo=%2Fmy-decks`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  out[key] = await page.evaluate(() =>
    [...document.querySelectorAll("[data-card-name]")].map((el) => ({
      name: el.getAttribute("data-card-name"),
      controls: [...el.querySelectorAll("button")].map((b) => (b.disabled ? "DISABLED:" : "") + (b.getAttribute("aria-label") ?? "")),
    })),
  );
  await ctx.close();
}
for (let i = 0; i < Math.max(out.react.length, out.svelte.length); i++) {
  const r = out.react[i], s = out.svelte[i];
  const a = JSON.stringify(r?.controls), b = JSON.stringify(s?.controls);
  if (a !== b) console.log(`row ${i} ${r?.name}:\n  react: ${a}\n  svelte: ${b}`);
}
console.log("done", out.react.length, out.svelte.length);
await browser.close();
