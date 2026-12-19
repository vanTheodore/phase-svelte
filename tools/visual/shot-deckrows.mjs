/**
 * shot-deckrows.mjs — parity driver for the loaded-deck surface:
 * `/deck-builder?deck=4c%20Control&returnTo=%2Fmy-decks` — group headers, entry
 * rows, controls, and the sideboard lane (warmed profile so the deck record
 * exists on both sides).
 */
import chromium from "@sparticuz/chromium";
import { chromium as playwright } from "playwright-core";

const REACT = process.env.REACT_URL ?? "http://127.0.0.1:5180";
const SVELTE = process.env.SVELTE_URL ?? "http://127.0.0.1:5173";
const DECK = process.env.DECK ?? "4c Control";

const exe = await chromium.executablePath();
const browser = await playwright.launch({
  executablePath: exe,
  args: chromium.args,
  headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" },
});

async function capture(base, out) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  const url = `${base}/deck-builder?deck=${encodeURIComponent(DECK)}&returnTo=%2Fmy-decks`;
  await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(2500);
  // Warm reload: the deck record must be materialised before the mount
  // snapshot reads it (see shot-deckbuilder.mjs).
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const shot = await page.screenshot({ fullPage: false });
  await import("node:fs").then((fs) => fs.writeFileSync(out, shot));
  const facts = await page.evaluate(() => {
    const rows = [...document.querySelectorAll("[data-card-name]")].map((el) => ({
      name: el.getAttribute("data-card-name"),
      text: (el.textContent ?? "").trim().replace(/\s+/g, " "),
      controls: [...el.querySelectorAll("button")].map((b) => b.getAttribute("aria-label") ?? b.textContent.trim()),
    }));
    const headers = [...document.querySelectorAll(".mb-1.flex.items-center.justify-between")]
      .map((el) => (el.textContent ?? "").trim().replace(/\s+/g, " "));
    const tabs = [...document.querySelectorAll('[class*="grid-cols-2"] button')].map((el) =>
      (el.textContent ?? "").trim(),
    );
    return { tabs, headers, rows: rows.slice(0, 8), rowCount: rows.length };
  });
  // Sideboard tab: second grid button.
  await page.locator('[class*="grid-cols-2"] button').nth(1).click();
  await page.waitForTimeout(300);
  const side = await page.evaluate(() => {
    const headers = [...document.querySelectorAll(".mb-1.flex.items-center.justify-between")]
      .map((el) => (el.textContent ?? "").trim().replace(/\s+/g, " "));
    const hint = [...document.querySelectorAll(".rounded.border.border-dashed")]
      .map((el) => (el.textContent ?? "").trim());
    return { headers, hint };
  });
  await ctx.close();
  return { facts, side, consoleErrors };
}

const [react, svelte] = await Promise.all([
  capture(REACT, "tools/visual/shots/react-deckrows.png"),
  capture(SVELTE, "tools/visual/shots/svelte-deckrows.png"),
]);

console.log("=== REACT ===");
console.log(JSON.stringify(react, null, 1).slice(0, 3000));
console.log("=== SVELTE ===");
console.log(JSON.stringify(svelte, null, 1).slice(0, 3000));

const r = react.facts;
const s = svelte.facts;
console.log("tabs equal:", JSON.stringify(r.tabs) === JSON.stringify(s.tabs), r.tabs);
console.log("headers equal (ws-insensitive):", JSON.stringify(r.headers.map((t) => t.replace(/\s+/g, ""))) === JSON.stringify(s.headers.map((t) => t.replace(/\s+/g, ""))));
console.log("row names equal:", JSON.stringify(r.rows.map((x) => x.name)) === JSON.stringify(s.rows.map((x) => x.name)));
const strip = (t) => t.replace(/\s+/g, "");
console.log("row texts equal (ws-insensitive):", JSON.stringify(r.rows.map((x) => strip(x.text))) === JSON.stringify(s.rows.map((x) => strip(x.text))));
console.log("row controls equal:", JSON.stringify(r.rows.map((x) => x.controls)) === JSON.stringify(s.rows.map((x) => x.controls)));
console.log("row counts:", r.rowCount, s.rowCount);
console.log("side headers equal (ws-insensitive):", JSON.stringify(react.side.headers.map((t) => t.replace(/\s+/g, ""))) === JSON.stringify(svelte.side.headers.map((t) => t.replace(/\s+/g, ""))), react.side.headers);
console.log("side hints equal:", JSON.stringify(react.side.hint) === JSON.stringify(svelte.side.hint), react.side.hint);
console.log("consoleErrors react=%d svelte=%d", react.consoleErrors.length, svelte.consoleErrors.length);
if (svelte.consoleErrors.length) console.log(svelte.consoleErrors.slice(0, 4));

await browser.close();
