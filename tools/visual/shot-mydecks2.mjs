// /my-decks feed parity probe (React :5180 vs Svelte :5173) — AFTER the
// bundled-feed bootstrap settles. Waits for phase-feed-subscriptions, reloads
// (mounts with data present), then compares the Decks tab (bundled Starter
// Decks section + tiles) and the Subscriptions tab (feed sections + tiles).
// Screenshots via CDP (Playwright's screenshot hangs on CSS animations).
import fs from "node:fs";
import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";

const exec = await chromium.executablePath();
const browser = await pw.launch({
  executablePath: exec,
  headless: true,
  args: chromium.args,
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" },
});

async function cdpShot(page, path) {
  const cdp = await page.context().newCDPSession(page);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path, Buffer.from(data, "base64"));
  await cdp.detach();
}

const facts = (page) =>
  page.evaluate(() => {
    const txt = (el) => (el ? el.textContent.trim() : null);
    const sectionBtns = [...document.querySelectorAll("button[aria-expanded]")];
    const tiles = [...document.querySelectorAll('[role="button"]')]
      .filter((b) => b.className.includes("rounded-xl"))
      .map((b) => b.innerText.trim().replace(/\n+/g, " | "));
    return {
      quickActions: [...document.querySelectorAll("button")]
        .map(txt)
        .filter((t) => t === "New folder" || t === "Collapse all" || t === "Expand all"),
      sections: sectionBtns.map((b) => b.innerText.trim().replace(/\n+/g, " ")),
      tileCount: tiles.length,
      tilesFirst6: tiles.slice(0, 6),
      tilesLast2: tiles.slice(-2),
    };
  });

const subsFacts = (page) =>
  page.evaluate(() => {
    const heads = [...document.querySelectorAll("h3")].map((h) => h.innerText.trim().replace(/\n+/g, " | "));
    const attrs = [...document.querySelectorAll("p")]
      .map((p) => p.innerText.trim())
      .filter((t) => t.includes("Data provided by") || t.includes("Datos proporcionados"));
    const tiles = [...document.querySelectorAll('[role="button"]')]
      .filter((b) => b.className.includes("rounded-xl"))
      .length;
    return { heads, attributions: attrs, tileCount: tiles };
  });

const out = {};
for (const [name, base] of [
  ["react", "http://localhost:5180"],
  ["svelte", "http://localhost:5173"],
]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${base}/my-decks`, { waitUntil: "networkidle" });
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(250);
    const ready = await page.evaluate(() => {
      try {
        return JSON.parse(localStorage.getItem("phase-feed-subscriptions") ?? "[]").length > 0;
      } catch {
        return false;
      }
    });
    if (ready) break;
  }
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  out[`${name}Decks`] = await facts(page);
  await cdpShot(page, `tools/visual/shots/${name}-mydecks-bundled.png`);

  await page.evaluate(() => {
    const group = document.querySelector('[role="group"]');
    group?.querySelectorAll("button")[1]?.click();
  });
  await page.waitForTimeout(400);
  out[`${name}Subs`] = await subsFacts(page);
  await cdpShot(page, `tools/visual/shots/${name}-mydecks-subs-fed.png`);
  await page.close();
}
await browser.close();
fs.writeFileSync("tools/visual/shots/mydecks-feed-facts.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
