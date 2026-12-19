import fs from "node:fs";
import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";
const exec = await chromium.executablePath();
const browser = await pw.launch({ executablePath: exec, headless: true, args: chromium.args, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto("http://localhost:5173/my-decks", { waitUntil: "networkidle" });
await page.waitForTimeout(500);
const info = await page.evaluate(() => {
  return [...document.querySelectorAll("button")].filter(b => b.getAttribute("aria-haspopup") === "listbox").map(b => {
    const r = b.getBoundingClientRect();
    const span = b.querySelector("span");
    const svg = b.querySelector("svg");
    return {
      text: b.textContent.trim(),
      rect: { w: r.width, h: r.height },
      display: getComputedStyle(b).display,
      alignItems: getComputedStyle(b).alignItems,
      justifyContent: getComputedStyle(b).justifyContent,
      spanRect: span ? { w: span.getBoundingClientRect().width, h: span.getBoundingClientRect().height, display: getComputedStyle(span).display } : null,
      svgRect: svg ? { w: svg.getBoundingClientRect().width, h: svg.getBoundingClientRect().height, x: svg.getBoundingClientRect().x, y: svg.getBoundingClientRect().y } : null,
    };
  });
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
