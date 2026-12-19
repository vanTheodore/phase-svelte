// Ground truth: React /deck-builder in the WASM-stub sandbox (fresh create=1).
import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";
const exec = await chromium.executablePath();
const browser = await pw.launch({ executablePath: exec, headless: true, args: chromium.args, env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const logs = [];
page.on("console", (msg) => { if (msg.type() === "error") logs.push(msg.text().slice(0, 160)); });
await page.goto("http://localhost:5180/deck-builder?create=1&returnTo=%2Fmy-decks", { waitUntil: "networkidle" });
await page.waitForTimeout(2500);
const facts = await page.evaluate(() => {
  const txt = document.body.innerText;
  return {
    headings: [...document.querySelectorAll("h1,h2,h3")].map(h => h.innerText.trim()).slice(0, 15),
    buttons: [...document.querySelectorAll("button")].map(b => b.innerText.trim()).filter(Boolean).slice(0, 30),
    inputs: [...document.querySelectorAll("input")].map(i => ({ ph: i.placeholder, type: i.type, value: i.value })).slice(0, 10),
    textSample: txt.slice(0, 2000),
  };
});
console.log(JSON.stringify(facts, null, 1));
console.log("CONSOLE:", JSON.stringify(logs.slice(0, 8), null, 1));
const fs = await import("node:fs");
const cdp = await page.context().newCDPSession(page);
const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("tools/visual/shots/react-deckbuilder.png", Buffer.from(data, "base64"));
await browser.close();
