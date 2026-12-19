import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";
const exec = await chromium.executablePath();
const browser = await pw.launch({ executablePath: exec, headless: true, args: chromium.args, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const logs = [];
page.on("console", (msg) => { if (msg.type() === "error" || msg.type() === "warning") logs.push(msg.text().slice(0, 200)); });
await page.goto("http://localhost:5173/my-decks", { waitUntil: "networkidle" });
await page.waitForTimeout(4000);
// Test mana symbol image directly in browser context
const imgState = await page.evaluate(async () => {
  const result = await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ ok: true, w: img.naturalWidth });
    img.onerror = () => resolve({ ok: false });
    img.src = "https://svgs.scryfall.io/card-symbols/W.svg";
    setTimeout(() => resolve({ ok: "timeout" }), 5000);
  });
  const pipImgs = [...document.querySelectorAll('img[alt="W"], img[alt="G"], img[alt="B"]')].slice(0, 3).map(i => ({ alt: i.alt, nw: i.naturalWidth, complete: i.complete }));
  return { directScryfall: result, pipImgs };
});
// Test feed fetches from the page origin
const feedResults = await page.evaluate(async () => {
  const names = ["starter-decks", "mtggoldfish-standard", "mtggoldfish-vintage", "topdeck-cedh", "mtggoldfish-modern"];
  const out = {};
  for (const n of names) {
    try {
      const r = await fetch(`/feeds/${n}.json`);
      const d = await r.json();
      out[n] = { status: r.status, decks: d.decks?.length ?? 0, badDecks: (d.decks ?? []).filter(x => !(Array.isArray(x.main) && x.main.length > 0 && typeof x.name === "string")).length, sampleKeys: d.decks?.[0] ? Object.keys(d.decks[0]) : [] };
    } catch (e) { out[n] = { error: String(e).slice(0, 120) }; }
  }
  return out;
});
console.log(JSON.stringify({ imgState, feedResults, logs: logs.slice(0, 12) }, null, 1));
await browser.close();
