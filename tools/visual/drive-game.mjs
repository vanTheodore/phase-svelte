// Drive the Svelte port to a mid-game state (lands in play), screenshot it
// and probe the bottom-bar geometry (lands x, pile overlay, corner, reserves).
// Recipe: Play tile → Keep hand → play lands → Pass turn → corner confirms.
import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";
import path from "node:path";

const URL = process.env.SVELTE_URL ?? "http://127.0.0.1:5173/";
const OUT = path.resolve("tools/visual/shots/svelte-game-mid.png");

const exec = await chromium.executablePath();
const browser = await pw.launch({
  executablePath: exec,
  headless: true,
  args: chromium.args,
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" },
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });

await page.goto(URL, { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
await page.waitForTimeout(2000);

// Enter the demo table from the home tile.
const playTile = page.locator("button", { hasText: "Play vs AI" }).first();
if (await playTile.isVisible().catch(() => false)) await playTile.click();
await page.waitForTimeout(2500);

// Mulligan.
const keep = page.getByRole("button", { name: /keep hand/i }).first();
if (await keep.isVisible().catch(() => false)) {
  await keep.click().catch(() => {});
  await page.waitForTimeout(1500);
}

const clickable = (name) => page.locator(".hand-slot button:not([disabled])", { hasText: name }).first();
const passBtn = page.getByRole("button", { name: "Pass turn", exact: true });
const corner = page.locator(".corner button:not([disabled])");
const chip = page.locator(".top-chip");

async function tryPlayLand() {
  for (const land of ["Forest", "Island", "Mountain", "Plains", "Swamp"]) {
    const b = clickable(land);
    if (await b.isVisible().catch(() => false)) {
      await b.click().catch(() => {});
      await page.waitForTimeout(600);
      return true;
    }
  }
  return false;
}

async function cornerClick() {
  const b = corner.first();
  if (!(await b.isVisible().catch(() => false))) return false;
  const label = (await b.textContent().catch(() => "")) ?? "";
  if (/concede|cancel/i.test(label)) return false;
  await b.click().catch(() => {});
  await page.waitForTimeout(700);
  return true;
}

// Play up to ~10 turns worth of actions.
for (let i = 0; i < 60; i++) {
  const state = ((await chip.textContent().catch(() => "")) ?? "").trim();
  if (state.includes("GameOver")) break;
  if (await keep.isVisible().catch(() => false)) {
    await keep.click().catch(() => {});
    await page.waitForTimeout(800);
    continue;
  }
  if (await tryPlayLand()) continue;
  if (await cornerClick()) continue;
  if (await passBtn.isVisible().catch(() => false)) {
    await passBtn.click().catch(() => {});
    await page.waitForTimeout(700);
    continue;
  }
  await page.waitForTimeout(400);
}

await page.waitForTimeout(1200);
// Clicks (scrollIntoView) can leave the page scrolled; reset for a clean shot.
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(300);
await page.screenshot({ path: OUT });

const probe = await page.evaluate(() => {
  const r = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)];
  };
  const center = document.querySelector(".center");
  return {
    chip: (document.querySelector(".top-chip")?.textContent ?? "").trim().slice(0, 40),
    landsCell: r(".bottom-bar .lands-cell"), // scoped: BattlefieldView has its own .lands-cell in the opp pane
    firstLandCard: r(".bottom-bar .row.lands img, .bottom-bar .row.lands .card"),
    rail: r(".my-rail"),
    corner: r(".corner"),
    table: r(".table"),
    bottomBar: r(".bottom-bar"),
    centerRect: center ? [Math.round(center.getBoundingClientRect().x), Math.round(center.getBoundingClientRect().width)] : null,
    combatLine: r(".combat-line"),
    handRow: r(".player-hand-row"),
    hand: r(".player-hand-row .hand-row, .player-hand-row [class*='hand']"),
    midRow: r(".mid-row"),
    reserves: center
      ? {
          piles: center.style.getPropertyValue("--hand-piles-reserve"),
          corner: center.style.getPropertyValue("--corner-hand-reserve"),
        }
      : null,
    tableStyle: (() => {
      const t = document.querySelector(".table");
      if (!t) return null;
      const s = getComputedStyle(t);
      const scroll = { left: t.scrollLeft, top: t.scrollTop, sw: t.scrollWidth, cw: t.clientWidth, active: (document.activeElement?.className || document.activeElement?.tagName || "").toString().slice(0, 60) };
      return { scroll, align: s.alignItems, pad: s.padding, ml: s.marginLeft, wrap: s.flexWrap, kids: [...t.children].map((c) => { const cs = getComputedStyle(c); const b = c.getBoundingClientRect(); return { cls: (c.className || c.tagName).toString().slice(0, 26), x: Math.round(b.x), w: Math.round(b.width), ml: cs.marginLeft, mr: cs.marginRight, wCss: cs.width, as: cs.alignSelf } }) };
    })(),
  };
});
console.log(JSON.stringify(probe, null, 1));
console.log("shot:", OUT);
await browser.close();
