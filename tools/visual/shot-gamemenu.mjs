// Open the in-game GameMenu and capture it (trigger geometry + dropdown).
import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";
import path from "node:path";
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
if (await keep.isVisible().catch(() => false)) { await keep.click().catch(() => {}); await page.waitForTimeout(1200); }
// open the menu
await page.locator("[data-game-menu-anchor] button").first().click();
await page.waitForTimeout(600);
const probe = await page.evaluate(() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect();
    return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
  const anchor = document.querySelector("[data-game-menu-anchor]");
  const trigger = anchor?.querySelector("button");
  const roundel = trigger?.parentElement;
  const dd = anchor?.querySelector(".game-menu-scroll");
  return {
    roundel: r(roundel), trigger: r(trigger), dropdown: r(dd),
    triggerRadius: trigger ? getComputedStyle(trigger).borderRadius : null,
    ddRadius: dd ? getComputedStyle(dd).borderRadius : null,
    items: dd ? [...dd.querySelectorAll("button")].map(b => b.textContent.trim().slice(0, 30)) : [],
    labels: dd ? [...dd.querySelectorAll("div")].filter(d => /VIEW|TOOLS|GAME|View|Tools|Game/i.test(d.textContent) && d.children.length === 0).map(d => d.textContent.trim()) : [],
  };
});
console.log(JSON.stringify(probe, null, 1));
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: path.resolve("tools/visual/shots/svelte-gamemenu.png") });
await browser.close();
