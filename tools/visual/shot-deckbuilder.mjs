/**
 * shot-deckbuilder.mjs — parity driver for `/deck-builder?create=1&returnTo=%2Fmy-decks`
 * (the fresh-create surface: toolbar, format pills, deck panel header, CURRENT
 * LIST, mana curve rail).
 */
import { readFile } from "node:fs/promises";
import chromium from "@sparticuz/chromium";
import { chromium as playwright } from "playwright-core";

const REACT = process.env.REACT_URL ?? "http://127.0.0.1:5180";
const SVELTE = process.env.SVELTE_URL ?? "http://127.0.0.1:5173";

const exe = await chromium.executablePath();
const browser = await playwright.launch({
  executablePath: exe,
  args: chromium.args,
  headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" },
});

async function capture(base, out, viewport = { width: 1280, height: 800 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  await page.goto(`${base}/deck-builder?create=1&returnTo=%2Fmy-decks`, {
    waitUntil: "networkidle",
    timeout: 60000,
  });
  // Cold boot races the feed bootstrap (both apps snapshot the saved-deck
  // library at mount). Reload once so the library is materialised — the
  // warmed-profile truth a real user sees.
  await page.waitForTimeout(2500);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const shot = await page.screenshot({ fullPage: false });
  await import("node:fs").then((fs) => fs.writeFileSync(out, shot));
  const facts = await page.evaluate(() => {
    const texts = (sel) =>
      [...document.querySelectorAll(sel)].map((el) =>
        (el.textContent ?? "").trim().replace(/\s+/g, " "),
      );
    const input = document.querySelector('input[type="text"]');
    return {
      toolbarButtons: texts(
        'button:not([aria-pressed]):not([aria-label])'
      ).filter((t) => t && t.length < 30),
      pills: texts("button").filter((t) => t && t.length < 22).slice(0, 60),
      placeholder: input?.getAttribute("placeholder") ?? null,
      value: input ? input.value : null,
      headings: texts("h4, [class*='uppercase']"),
      tabs: texts('[role="tab"], .grid button, [class*="grid-cols-2"] button'),
      hasManaCurve: !!document.querySelector("[data-mana-curve]"),
      axisLabels: [...document.querySelectorAll("[data-mana-curve] span")].map((el) =>
        (el.textContent ?? "").trim(),
      ),
    };
  });
  await ctx.close();
  return { facts, consoleErrors };
}

const [react, svelte] = await Promise.all([
  capture(REACT, "tools/visual/shots/react-deckbuilder.png"),
  capture(SVELTE, "tools/visual/shots/svelte-deckbuilder.png"),
]);

console.log("=== REACT facts ===");
console.log(JSON.stringify(react.facts, null, 1));
console.log("=== SVELTE facts ===");
console.log(JSON.stringify(svelte.facts, null, 1));
console.log("consoleErrors react=%d svelte=%d", react.consoleErrors.length, svelte.consoleErrors.length);
if (svelte.consoleErrors.length) console.log(svelte.consoleErrors.slice(0, 5));

const r = react.facts;
const s = svelte.facts;
console.log("placeholder:", JSON.stringify([r.placeholder, s.placeholder]));
console.log("hasManaCurve:", r.hasManaCurve, s.hasManaCurve);
console.log("pills equal:", JSON.stringify(r.pills) === JSON.stringify(s.pills));
console.log("  react pills:", r.pills.length, "svelte pills:", s.pills.length);

await browser.close();
