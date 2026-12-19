import chromium from "@sparticuz/chromium";
import { chromium as playwright } from "playwright-core";
const exe = await chromium.executablePath();
const browser = await playwright.launch({ executablePath: exe, args: chromium.args, headless: true, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
const out = {};
for (const [key, base] of [["react", "http://127.0.0.1:5180"], ["svelte", "http://127.0.0.1:5173"]]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/deck-builder?deck=4c%20Control&returnTo=%2Fmy-decks`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  out[key] = await page.evaluate(() => {
    const rows = [...document.querySelectorAll("[data-card-name]")].map((el) => ({
      text: (el.textContent ?? "").replace(/\s+/g, " ").trim(),
      controls: [...el.querySelectorAll("button")].map((b) => b.getAttribute("aria-label") ?? ""),
    }));
    const headers = [...document.querySelectorAll(".mb-1.flex.items-center.justify-between")].map((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim());
    return { rows: rows.slice(0, 4), headers: headers.slice(0, 3) };
  });
  await ctx.close();
}
for (let i = 0; i < 4; i++) {
  const r = out.react.rows[i], s = out.svelte.rows[i];
  if (!r || !s) { console.log(`row ${i} missing`, !!r, !!s); continue; }
  console.log(`row${i} text:`, JSON.stringify(r.text), "|", JSON.stringify(s.text));
  console.log(`row${i} ctrl:`, JSON.stringify(r.controls), "|", JSON.stringify(s.controls));
}
console.log("headers react:", JSON.stringify(out.react.headers));
console.log("headers svelte:", JSON.stringify(out.svelte.headers));
await browser.close();
