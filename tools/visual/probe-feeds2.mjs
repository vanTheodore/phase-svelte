import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";
const exec = await chromium.executablePath();
const browser = await pw.launch({ executablePath: exec, headless: true, args: chromium.args, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto("http://localhost:5180/my-decks", { waitUntil: "networkidle" });
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(250);
  const ready = await page.evaluate(() => (JSON.parse(localStorage.getItem("phase-feed-subscriptions") ?? "[]")).length > 0);
  if (ready) break;
}
await page.waitForTimeout(2000);
const keys = await page.evaluate(() => {
  const deckKeys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith("phase-deck-")) deckKeys.push(k.slice("phase-deck-".length));
  }
  return { count: deckKeys.length, sample: deckKeys.slice(0, 6) };
});
console.log("deck keys after init:", JSON.stringify(keys));
// Re-mount: navigate home then back to /my-decks
await page.evaluate(() => history.pushState(null, "", "/"));
await page.goto("http://localhost:5180/", { waitUntil: "networkidle" });
await page.goto("http://localhost:5180/my-decks", { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const after = await page.evaluate(() => {
  const txt = document.body.innerText;
  return {
    hasStarterSection: txt.includes("Starter Decks"),
    hasEmptyBox: txt.includes("No decks match this filter"),
    sections: [...document.querySelectorAll("h3")].map(h => h.textContent.trim()).slice(0, 12),
    snippet: txt.slice(txt.indexOf("My Decks"), txt.indexOf("My Decks") + 800),
  };
});
console.log("after remount:", JSON.stringify(after, null, 1));
await browser.close();
