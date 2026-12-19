// Ground truth for feed-driven UI on React :5180 after initializeFeeds settles.
import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";
const exec = await chromium.executablePath();
const browser = await pw.launch({ executablePath: exec, headless: true, args: chromium.args, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto("http://localhost:5180/my-decks", { waitUntil: "networkidle" });
// Wait for feed init to settle: subscriptions JSON present + stable.
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(250);
  const ready = await page.evaluate(() => {
    try {
      const s = JSON.parse(localStorage.getItem("phase-feed-subscriptions") ?? "[]");
      return s.length > 0;
    } catch { return false; }
  });
  if (ready) break;
}
await page.waitForTimeout(1500);
const facts = await page.evaluate(() => {
  const subs = JSON.parse(localStorage.getItem("phase-feed-subscriptions") ?? "[]");
  const origins = JSON.parse(localStorage.getItem("phase-feed-deck-origins") ?? "{}");
  const active = localStorage.getItem("phase-active-deck");
  // Decks tab content: headings + tile names
  const headings = [...document.querySelectorAll("h3, [role='heading']")].map(h => h.textContent.trim()).slice(0, 10);
  const tiles = [...document.querySelectorAll("button.group, [role='button']")].map(b => b.textContent.trim().slice(0, 40)).slice(0, 20);
  return {
    subs: subs.map(s => ({ id: s.sourceId, refreshed: new Date(s.lastRefreshedAt).toLocaleDateString(), version: s.lastVersion })),
    originCount: Object.keys(origins).length,
    originSample: Object.entries(origins).slice(0, 8),
    active,
    headings, tiles,
    bodyText: document.body.innerText.slice(0, 1200),
  };
});
console.log(JSON.stringify(facts, null, 1));
await browser.close();
