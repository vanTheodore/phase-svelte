import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";
const exec = await chromium.executablePath();
const browser = await pw.launch({ executablePath: exec, headless: true, args: chromium.args, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
const page = await browser.newPage();
await page.goto("http://localhost:5180/", { waitUntil: "domcontentloaded" });
const results = await page.evaluate(async () => {
  const urls = {
    svgs: "https://svgs.scryfall.io/card-symbols/W.svg",
    api: "https://api.scryfall.com/cards/named?exact=Lightning%20Bolt&format=image&version=art_crop",
    cards: "https://cards.scryfall.io/normal/front/0/0/00000000-0000-0000-0000-000000000000.jpg",
    backs: "https://backs.scryfall.io/normal/0/a/0aeebaf5-8c7d-4636-9e82-8c27447861f7.jpg",
  };
  const out = {};
  for (const [k, u] of Object.entries(urls)) {
    out[k] = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ ok: true, w: img.naturalWidth });
      img.onerror = () => resolve({ ok: false });
      img.src = u;
      setTimeout(() => resolve({ ok: "timeout" }), 6000);
    });
  }
  return out;
});
console.log(JSON.stringify(results, null, 1));
await browser.close();
