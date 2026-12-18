// Drive the game and screenshot as soon as the stack panel has entries.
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

const clickable = (name) => page.locator(".hand-slot button:not([disabled])", { hasText: name }).first();
const passBtn = page.getByRole("button", { name: "Pass turn", exact: true });
const corner = page.locator(".corner button:not([disabled])");

const grab = async () => {
  const ok = await page.evaluate(() => {
    const el = document.querySelector(".stack-widget .entry");
    if (!el) return false;
    const w = document.querySelector(".stack-widget");
    const panel = document.querySelector(".stack-widget .panel");
    const head = document.querySelector(".stack-widget .panel-head");
    const entries = [...document.querySelectorAll(".stack-widget .entry")].map(e => {
      const r = e.getBoundingClientRect();
      return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
    });
    const pills = [...document.querySelectorAll(".stack-widget .entry button span")].map(s => s.textContent.trim());
    const badges = [...document.querySelectorAll(".stack-widget .entry > span")].map(s => s.textContent.trim());
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect();
      return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
    window.__stackProbe = { widget: r(w), panel: r(panel), head: r(head), entries, pills, badges,
      title: head?.textContent?.trim().slice(0, 40) };
    return true;
  });
  if (!ok) return false;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.resolve("tools/visual/shots/svelte-stack.png") });
  console.log(JSON.stringify(await page.evaluate(() => window.__stackProbe), null, 1));
  return true;
};

let shot = false;
for (let i = 0; i < 120 && !shot; i++) {
  // Cast a creature first (its spell sits on the stack through the window),
  // then poll hard — the stack can resolve within a beat.
  for (const spell of ["Craw Wurm", "Grizzly Bears", "Hill Giant", "Llanowar Elves"]) {
    const b = clickable(spell);
    if (await b.isVisible().catch(() => false)) {
      await b.click().catch(() => {});
      for (let k = 0; k < 30; k++) {
        if (await grab()) { shot = true; break; }
        await page.waitForTimeout(60);
      }
      break;
    }
  }
  if (shot) break;
  if (await grab()) { shot = true; break; }
  // advance the game
  for (const land of ["Forest", "Island", "Mountain", "Plains", "Swamp"]) {
    const b = clickable(land);
    if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await page.waitForTimeout(400); break; }
  }
  const cb = corner.first();
  if (await cb.isVisible().catch(() => false)) {
    const label = ((await cb.textContent().catch(() => "")) ?? "").trim();
    if (!/concede|cancel/i.test(label)) { await cb.click().catch(() => {}); await page.waitForTimeout(500); continue; }
  }
  if (await passBtn.isVisible().catch(() => false)) { await passBtn.click().catch(() => {}); await page.waitForTimeout(500); continue; }
  await page.waitForTimeout(300);
}
if (!shot) console.log("no stack captured");
await browser.close();
