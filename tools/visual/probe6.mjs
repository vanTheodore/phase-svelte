import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";
const exec = await chromium.executablePath();
const browser = await pw.launch({ executablePath: exec, headless: true, args: chromium.args,
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
await page.waitForTimeout(2000);
const t = page.locator("button", { hasText: "Play vs AI" }).first();
if (await t.isVisible().catch(() => false)) await t.click();
await page.waitForTimeout(2500);
const keep = page.getByRole("button", { name: /keep hand/i }).first();
if (await keep.isVisible().catch(() => false)) { await keep.click().catch(() => {}); await page.waitForTimeout(1000); }
const out = await page.evaluate(() => {
  const doc = document.documentElement;
  const wide = [...document.querySelectorAll("*")].map(el => {
    const r = el.getBoundingClientRect();
    return { cls: String(el.className).slice(0, 50), tag: el.tagName, right: Math.round(r.right), left: Math.round(r.left), w: Math.round(r.width) };
  }).filter(x => x.right > 1601 || x.left < -1).sort((a, b) => b.right - a.right).slice(0, 8);
  return {
    scrollW: doc.scrollWidth, clientW: doc.clientWidth, scrollLeft: doc.scrollLeft, scrollTop: doc.scrollTop,
    bodyScrollW: document.body.scrollWidth,
    overflowing: wide,
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
