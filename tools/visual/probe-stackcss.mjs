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
if (await keep.isVisible().catch(() => false)) { await keep.click().catch(() => {}); await page.waitForTimeout(1200); }
// cast something to get a widget
for (const spell of ["Craw Wurm", "Grizzly Bears", "Hill Giant", "Llanowar Elves"]) {
  const b = page.locator(".hand-slot button:not([disabled])", { hasText: spell }).first();
  if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
await page.waitForTimeout(300);
const out = await page.evaluate(() => {
  const w = document.querySelector(".stack-widget");
  if (!w) return { missing: true };
  const s = getComputedStyle(w);
  const aside = document.querySelector(".stack-rail");
  const sa = aside ? getComputedStyle(aside) : null;
  // does a stylesheet rule for .stack-widget exist?
  let ruleFound = null;
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules) {
        if (rule.selectorText && rule.selectorText.includes("stack-widget")) {
          ruleFound = (ruleFound ?? []).concat(rule.selectorText + " {" + rule.style.cssText.slice(0, 120) + "}");
        }
      }
    } catch {}
  }
  return {
    cls: w.className, position: s.position, right: s.right, width: s.width,
    transform: s.transform, zIndex: s.zIndex,
    inlineStyle: w.getAttribute("style"),
    asideWidth: sa?.width, asidePos: sa?.position,
    rules: ruleFound,
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
