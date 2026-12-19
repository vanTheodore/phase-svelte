/**
 * shot-search.mjs — parity driver for the deck-builder search surface: the
 * Filters rail (open state) and the criteria state (footer error from the
 * sandbox's engine stub + results canvas swap).
 */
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

async function capture(base, out) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  await page.goto(`${base}/deck-builder?create=1&returnTo=%2Fmy-decks`, {
    waitUntil: "networkidle",
    timeout: 60000,
  });
  // Warmed profile (see shot-deckbuilder.mjs): the saved-deck snapshot must
  // exist before mount so "Load deck..." renders on both sides.
  await page.waitForTimeout(2500);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.locator("button", { hasText: "Search" }).first().click();
  await page.waitForTimeout(600);
  const openShot = await page.screenshot({ fullPage: false });
  await import("node:fs").then((fs) => fs.writeFileSync(out, openShot));

  const facts = await page.evaluate(() => {
    const texts = (sel) =>
      [...document.querySelectorAll(sel)].map((el) => (el.textContent ?? "").trim().replace(/\s+/g, " ")).filter(Boolean);
    return {
      railHeader: texts('[class*="w-64"] span, [class*="w-64"] button'),
      inputs: [...document.querySelectorAll("input")]
        .filter((i) => i.offsetParent !== null)
        .map((i) => i.placeholder),
      pills: [...document.querySelectorAll('[class*="rounded-full"]')].map((b) => (b.textContent ?? "").trim()).filter((t) => t.length <= 3),
      selects: [...document.querySelectorAll('[aria-haspopup="listbox"]')].map((b) => (b.textContent ?? "").trim()),
      footer: texts(".text-xs.text-gray-400"),
    };
  });

  // Criteria state: type a query — the sandbox engine stub surfaces the card-DB error.
  await page.locator('input[placeholder="Search cards..."]').fill("Sol Ring");
  await page.waitForTimeout(1600);
  const criteria = await page.evaluate(() => {
    const texts = (sel) =>
      [...document.querySelectorAll(sel)].map((el) => (el.textContent ?? "").trim().replace(/\s+/g, " ")).filter(Boolean);
    return {
      footer: texts(".text-xs.text-gray-400"),
      red: texts(".text-red-400"),
      header: texts('button, span[class*="text-xs"]').filter((t) => t.includes("result") || t.includes("Back") || t.includes("deck")).slice(0, 4),
    };
  });
  const criteriaShot = await page.screenshot({ fullPage: false });
  await import("node:fs").then((fs) => fs.writeFileSync(out.replace(".png", "-criteria.png"), criteriaShot));
  await ctx.close();
  return { facts, criteria, consoleErrors };
}

const [react, svelte] = await Promise.all([
  capture(REACT, "tools/visual/shots/react-search.png"),
  capture(SVELTE, "tools/visual/shots/svelte-search.png"),
]);

const r = react.facts;
const s = svelte.facts;
console.log("open.railHeader equal:", JSON.stringify(r.railHeader) === JSON.stringify(s.railHeader), JSON.stringify(r.railHeader), "|", JSON.stringify(s.railHeader));
console.log("open.inputs equal:", JSON.stringify(r.inputs) === JSON.stringify(s.inputs), r.inputs);
console.log("open.pills equal:", JSON.stringify(r.pills) === JSON.stringify(s.pills), r.pills);
console.log("open.selects equal:", JSON.stringify(r.selects) === JSON.stringify(s.selects), r.selects);
console.log("open.footer equal:", JSON.stringify(r.footer) === JSON.stringify(s.footer), r.footer);
console.log("criteria.red equal:", JSON.stringify(react.criteria.red) === JSON.stringify(svelte.criteria.red));
console.log("  react red:", JSON.stringify(react.criteria.red));
console.log("  svelte red:", JSON.stringify(svelte.criteria.red));
console.log("criteria.header react:", JSON.stringify(react.criteria.header));
console.log("criteria.header svelte:", JSON.stringify(svelte.criteria.header));
console.log("consoleErrors react=%d svelte=%d", react.consoleErrors.length, svelte.consoleErrors.length);
if (svelte.consoleErrors.length) console.log(svelte.consoleErrors.slice(0, 4));

await browser.close();
