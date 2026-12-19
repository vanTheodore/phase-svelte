import chromium from "@sparticuz/chromium";
import { chromium as playwright } from "playwright-core";
const exe = await chromium.executablePath();
const browser = await playwright.launch({ executablePath: exe, args: chromium.args, headless: true, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
for (const [k, base] of [["react", "http://127.0.0.1:5180"], ["svelte", "http://127.0.0.1:5173"]]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/deck-builder?create=1&returnTo=%2Fmy-decks`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  await page.locator("button", { hasText: "Search" }).first().click();
  await page.waitForTimeout(500);
  const inputs = await page.evaluate(() =>
    [...document.querySelectorAll("input")]
      .filter((i) => i.offsetParent !== null)
      .map((i) => `${i.type}|${i.placeholder}`));
  console.log(k, JSON.stringify(inputs));
  await ctx.close();
}
await browser.close();
