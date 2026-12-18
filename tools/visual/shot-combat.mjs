// Drive to combat: attack with all, let the AI block, and capture the
// midfield CombatLine + BlockAssignmentLines (cyan blocker arcs).
import fs from "node:fs";
import path from "node:path";
import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";

const OUT = path.resolve("tools/visual/shots");
fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.SVELTE_URL ?? "http://127.0.0.1:5173/";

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
// Headless compositor can wedge on backdrop-filter during screenshots.
await page.addStyleTag({ content: "* { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }" }).catch(() => {});

const playTile = page.locator("button", { hasText: "Play vs AI" }).first();
if (await playTile.isVisible().catch(() => false)) await playTile.click();
await page.waitForTimeout(2500);
const keep = page.getByRole("button", { name: /keep hand/i }).first();
if (await keep.isVisible().catch(() => false)) {
  await keep.click().catch(() => {});
  await page.waitForTimeout(1500);
}

const cdp = await page.context().newCDPSession(page);
async function shot(name) {
  // Playwright's screenshot can wedge on the game view (font/stability wait);
  // CDP capture bypasses it.
  try {
    const t = Date.now();
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(OUT, name), Buffer.from(data, "base64"));
    console.log("shot ok:", name, Date.now() - t, "ms");
    return true;
  } catch (e) {
    console.log("shot failed:", name, String(e).slice(0, 100));
    return false;
  }
}

const clickable = (name) => page.locator(".hand-slot button:not([disabled])", { hasText: name }).first();
const passBtn = page.getByRole("button", { name: "Pass turn", exact: true });
const attackBtn = page.getByRole("button", { name: "Attack with all", exact: true });
const blockBtn = page.getByRole("button", { name: "Block with all", exact: true });
const corner = page.locator(".corner-panel button:not([disabled])");

async function tryPlayLand() {
  for (const land of ["Forest", "Island", "Mountain", "Plains", "Swamp"]) {
    const b = clickable(land);
    if (await b.isVisible().catch(() => false)) {
      await b.click().catch(() => {});
      await page.waitForTimeout(500);
      return true;
    }
  }
  // Cast any other playable card (creatures) so combat has bodies on both
  // sides — the AI needs blockers for the cyan assignment arcs.
  const any = page.locator(".hand-slot button:not([disabled])").first();
  if (await any.isVisible().catch(() => false)) {
    const label = ((await any.textContent().catch(() => "")) ?? "").trim();
    if (!/forest|island|mountain|plains|swamp/i.test(label)) {
      await any.click().catch(() => {});
      await page.waitForTimeout(500);
      return true;
    }
  }
  return false;
}

async function cornerClick() {
  const b = corner.first();
  if (!(await b.isVisible().catch(() => false))) return false;
  const label = ((await b.textContent().catch(() => "")) ?? "").trim();
  if (/concede|cancel|no attacks/i.test(label)) return false;
  await b.click().catch(() => {});
  await page.waitForTimeout(600);
  return true;
}

let sawBlockLines = false;
let sawCombatLine = false;

for (let i = 0; i < 90; i++) {
  const chip = ((await page.locator(".top-chip").textContent().catch(() => "")) ?? "").trim();
  if (chip.includes("GameOver")) break;

  if (await keep.isVisible().catch(() => false)) {
    await keep.click().catch(() => {});
    await page.waitForTimeout(700);
    continue;
  }

  // Combat actions first — they are the whole point of this drive.
  if (await attackBtn.isVisible().catch(() => false)) {
    await attackBtn.click().catch(() => {});
    console.log("clicked Attack with all @", chip);
    await page.waitForTimeout(900);
    continue;
  }
  if (await blockBtn.isVisible().catch(() => false)) {
    await blockBtn.click().catch(() => {});
    console.log("clicked Block with all @", chip);
    // The CombatDamage priority window is short — poll fast for the arcs.
    for (let f = 0; f < 40; f++) {
      const n = await page.evaluate(
        () => document.querySelectorAll('path[marker-end="url(#block-arrow-head)"]').length,
      );
      if (n > 0) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await shot("svelte-block-lines.png");
        sawBlockLines = true;
        break;
      }
      await page.waitForTimeout(100);
    }
    if (sawBlockLines) break;
    continue;
  }
  // Attackers window with no attackers available — advance like React's UI.
  const noAtk = page.getByRole("button", { name: "No attacks", exact: true });
  if (await noAtk.isVisible().catch(() => false)) {
    await noAtk.click().catch(() => {});
    await page.waitForTimeout(600);
    continue;
  }

  // Snapshot combat visuals as soon as they appear.
  const vis = await page.evaluate(() => ({
    line: !!document.querySelector(".combat-line.in-combat"),
    blockPaths: document.querySelectorAll('path[marker-end="url(#block-arrow-head)"]').length,
    anyMarkerPaths: document.querySelectorAll("path[marker-end]").length,
    svgs: document.querySelectorAll("svg").length,
    phase: (document.querySelector(".top-chip .phase")?.textContent ?? "").trim(),
  }));
  if (i % 15 === 0) console.log("iter", i, JSON.stringify(vis));
  if (vis.line && !sawCombatLine) {
    sawCombatLine = true;
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("svelte-combat-line.png");
  }
  if (vis.blockPaths > 0 && !sawBlockLines) {
    sawBlockLines = true;
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("svelte-block-lines.png");
    break;
  }

  if (await tryPlayLand()) continue;
  if (await cornerClick()) continue;
  if (await passBtn.isVisible().catch(() => false)) {
    await passBtn.click().catch(() => {});
    await page.waitForTimeout(600);
    continue;
  }
  await page.waitForTimeout(350);
}

const final = await page.evaluate(() => ({
  chip: (document.querySelector(".top-chip")?.textContent ?? "").trim().slice(0, 50),
  lineActive: !!document.querySelector(".combat-line.in-combat"),
  blockPaths: document.querySelectorAll('path[marker-end="url(#block-arrow-head)"]').length,
  attackPaths: document.querySelectorAll('path[marker-end="url(#attack-arrow-head)"]').length,
  combatLineRect: (() => {
    const el = document.querySelector(".combat-line");
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)];
  })(),
}));
console.log("FINAL:", JSON.stringify(final, null, 1));
console.log("anyMarkerPaths:", await page.evaluate(() => document.querySelectorAll("path[marker-end]").length));
await browser.close();
