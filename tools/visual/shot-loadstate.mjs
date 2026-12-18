// Load Game State modal: open from the menu footer, error path, happy path.
import fs from "node:fs";
import path from "node:path";
import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";

const OUT = path.resolve("tools/visual/shots");
fs.mkdirSync(OUT, { recursive: true });

const exec = await chromium.executablePath();
const browser = await pw.launch({
  executablePath: exec,
  headless: true,
  args: chromium.args,
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" },
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
await page.waitForTimeout(2000);

await page.addStyleTag({ content: "* { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }" }).catch(() => {});
// open the modal from the footer button
const footerBtn = page.locator("button", { hasText: /load (game )?state/i }).first();
console.log("footer button count:", await footerBtn.count());
await footerBtn.click();
await page.waitForTimeout(400);

const probe = await page.evaluate(() => {
  const r = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)];
  };
  const dialog = document.querySelector('[role="dialog"]');
  return {
    dialog: r('[role="dialog"]'),
    title: dialog?.querySelector("h2")?.textContent?.trim(),
    subtitle: dialog?.querySelector("p")?.textContent?.trim(),
    tabs: [...dialog.querySelectorAll(".flex-1")].map((b) => b.textContent.trim()),
    textarea: !!dialog.querySelector("textarea"),
    loadBtn: [...dialog.querySelectorAll("button")].map((b) => b.textContent.trim()),
    amberBorder: dialog.querySelector("textarea") ? null : null,
  };
});
console.log("PROBE:", JSON.stringify(probe, null, 1));
const shot = async (name) => { for (let i = 0; i < 3; i++) { try { await page.screenshot({ path: path.join(OUT, name), timeout: 8000, animations: "disabled", caret: "initial", scale: "css" }); return; } catch (e) { await page.waitForTimeout(400); } } console.log("shot failed:", name); };
await shot("svelte-loadstate.png");

// error path: invalid JSON
await page.locator('[role="dialog"] textarea').fill("this is not json");
await page.locator('[role="dialog"] button', { hasText: /^Load$/ }).click();
await page.waitForTimeout(300);
const err = await page.locator('[role="dialog"] [role="alert"]').textContent().catch(() => null);
console.log("ERROR PATH:", err);
await shot("svelte-loadstate-error.png");

// happy path: minimal authoritative-looking GameState
const valid = JSON.stringify({
  turn_number: 3,
  active_player: 0,
  phase: "Main1",
  players: [
    { id: 0, life: 20, mana_pool: { mana: [] }, hand: [], library: [], graveyard: [] },
    { id: 1, life: 17, mana_pool: { mana: [] }, hand: [], library: [], graveyard: [] },
  ],
  priority_player: 0,
  objects: {},
  next_object_id: 1,
  battlefield: [],
  stack: [],
  exile: [],
  rng_seed: 42,
  combat: null,
  waiting_for: { type: "Priority", data: { player: 0 } },
  has_pending_cast: false,
  lands_played_this_turn: 1,
  max_lands_per_turn: 1,
  priority_pass_count: 0,
  pending_replacement: null,
  layers_dirty: false,
  next_timestamp: 1,
});
await page.locator('[role="dialog"] textarea').fill(valid);
await page.locator('[role="dialog"] button', { hasText: /^Load$/ }).click();
await page.waitForTimeout(800);
const after = await page.evaluate(() => ({
  modalGone: !document.querySelector('[role="dialog"]'),
  gameView: !!document.querySelector(".game-view, [class*='bottom-bar'], .stack-rail"),
  bodySnippet: document.body.textContent.slice(0, 120).replace(/\s+/g, " "),
}));
console.log("AFTER LOAD:", JSON.stringify(after, null, 1));
await shot("svelte-loadstate-loaded.png");

await browser.close();
