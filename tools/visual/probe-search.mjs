import chromium from "@sparticuz/chromium";
import { chromium as playwright } from "playwright-core";
const exe = await chromium.executablePath();
const browser = await playwright.launch({ executablePath: exe, args: chromium.args, headless: true, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto("http://127.0.0.1:5180/deck-builder?create=1&returnTo=%2Fmy-decks", { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(1500);
await page.locator("button", { hasText: "Search" }).first().click();
await page.waitForTimeout(800);
const shot = await page.screenshot({ fullPage: false });
await import("node:fs").then((fs) => fs.writeFileSync("tools/visual/shots/react-search.png", shot));
const facts = await page.evaluate(() => {
  const texts = (sel) => [...document.querySelectorAll(sel)].map((el) => (el.textContent ?? "").trim().replace(/\s+/g, " ")).filter(Boolean);
  return {
    inputs: [...document.querySelectorAll("input")].map((i) => ({ type: i.type, ph: i.placeholder, value: i.value, aria: i.getAttribute("aria-label") })),
    buttons: texts("button").slice(0, 40),
    headings: texts("h4, [class*='uppercase']"),
    selects: [...document.querySelectorAll('[aria-haspopup="listbox"]')].map((b) => (b.textContent ?? "").trim()),
  };
});
console.log(JSON.stringify(facts, null, 1));
console.log("errors:", errors.length);
await browser.close();
