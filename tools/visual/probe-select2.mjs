import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";
const exec = await chromium.executablePath();
const browser = await pw.launch({ executablePath: exec, headless: true, args: chromium.args, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
for (const [name, base] of [["react", "http://localhost:5180"], ["svelte", "http://localhost:5173"]]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${base}/my-decks`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const info = await page.evaluate(() => {
    return [...document.querySelectorAll("button")].filter(b => b.getAttribute("aria-haspopup") === "listbox").map(b => {
      const r = b.getBoundingClientRect();
      return { label: b.getAttribute("aria-label"), text: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height) };
    });
  });
  console.log(name, JSON.stringify(info));
  await page.close();
}
await browser.close();
