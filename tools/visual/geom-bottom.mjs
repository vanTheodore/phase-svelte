// Bottom-bar geometry probe with scoped selectors (BattlefieldView also has
// a .lands-cell in the opponent pane).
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
// play one land
for (const land of ["Forest", "Island", "Mountain", "Plains", "Swamp"]) {
  const b = page.locator(".hand-slot button:not([disabled])", { hasText: land }).first();
  if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await page.waitForTimeout(800); break; }
}
const out = await page.evaluate(() => {
  const r = (sel) => { const el = document.querySelector(sel); if (!el) return null;
    const b = el.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
  const center = document.querySelector(".center");
  return {
    myLandsCell: r(".bottom-bar .lands-cell"),
    myFirstLand: r(".bottom-bar .row.lands img, .bottom-bar .row.lands .card"),
    myRowLands: r(".bottom-bar .row.lands"),
    rail: r(".my-rail"),
    corner: r(".corner"),
    handRow: r(".player-hand-row"),
    hand: r(".player-hand-row .hand-row"),
    reserves: center ? [center.style.getPropertyValue("--hand-piles-reserve"), center.style.getPropertyValue("--corner-hand-reserve")] : null,
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
