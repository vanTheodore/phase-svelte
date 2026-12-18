import path from "node:path";
import { chromium as pw } from "playwright-core";
import chromium from "@sparticuz/chromium";

const exec = await chromium.executablePath();
const browser = await pw.launch({ executablePath: exec, headless: true, args: chromium.args,
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib" } });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
await page.waitForTimeout(2000);
const playTile = page.locator("button", { hasText: "Play vs AI" }).first();
if (await playTile.isVisible().catch(() => false)) await playTile.click();
await page.waitForTimeout(2500);
const keep = page.getByRole("button", { name: /keep hand/i }).first();
if (await keep.isVisible().catch(() => false)) { await keep.click().catch(() => {}); await page.waitForTimeout(1500); }

const clickable = (name) => page.locator(".hand-slot button:not([disabled])", { hasText: name }).first();
const passBtn = page.getByRole("button", { name: "Pass turn", exact: true });
const attackBtn = page.getByRole("button", { name: "Attack with all", exact: true });
const blockBtn = page.getByRole("button", { name: "Block with all", exact: true });
const noAtk = page.getByRole("button", { name: "No attacks", exact: true });

async function tryPlay() {
  for (const land of ["Forest", "Island", "Mountain", "Plains", "Swamp"]) {
    const b = clickable(land);
    if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await page.waitForTimeout(450); return true; }
  }
  const any = page.locator(".hand-slot button:not([disabled])").first();
  if (await any.isVisible().catch(() => false)) {
    const label = ((await any.textContent().catch(() => "")) ?? "").trim();
    if (!/forest|island|mountain|plains|swamp/i.test(label)) { await any.click().catch(() => {}); await page.waitForTimeout(450); return true; }
  }
  return false;
}

let blockClicked = 0;
for (let i = 0; i < 160 && blockClicked < 1; i++) {
  if (await keep.isVisible().catch(() => false)) { await keep.click().catch(() => {}); continue; }
  if (await attackBtn.isVisible().catch(() => false)) { await attackBtn.click().catch(() => {}); await page.waitForTimeout(800); continue; }
  if (await blockBtn.isVisible().catch(() => false)) {
    await blockBtn.click().catch(() => {});
    blockClicked++;
    await page.waitForTimeout(500);
    // dump state right after blocking
    const dump = await page.evaluate(() => {
      const fixedSvgs = [...document.querySelectorAll("svg")].filter(s => getComputedStyle(s).position === "fixed");
      return {
        fixedSvgCount: fixedSvgs.length,
        fixedSvgHtml: fixedSvgs.map(s => s.outerHTML.slice(0, 400)),
        markerAttr: document.querySelectorAll('path[marker-end]').length,
        markerProp: [...document.querySelectorAll("path")].filter(p => p.markerEnd && p.markerEnd.baseVal !== undefined && String(p.markerEnd.baseVal.value ?? p.markerEnd.baseVal).includes("block")).length,
        anyG: document.querySelectorAll("svg g > path").length,
        anchors: document.querySelectorAll("[data-object-id]").length,
        chip: (document.querySelector(".top-chip")?.textContent ?? "").trim().slice(0, 60),
      };
    });
    console.log(JSON.stringify(dump, null, 1));
    break;
  }
  if (await noAtk.isVisible().catch(() => false)) { await noAtk.click().catch(() => {}); await page.waitForTimeout(500); continue; }
  if (await tryPlay()) continue;
  const corner = page.locator(".corner-panel button:not([disabled])").first();
  if (await corner.isVisible().catch(() => false)) {
    const label = ((await corner.textContent().catch(() => "")) ?? "").trim();
    if (!/concede|cancel|no attacks/i.test(label)) { await corner.click().catch(() => {}); await page.waitForTimeout(500); continue; }
  }
  if (await passBtn.isVisible().catch(() => false)) { await passBtn.click().catch(() => {}); await page.waitForTimeout(550); continue; }
  await page.waitForTimeout(350);
}
console.log("blockClicked:", blockClicked);
await browser.close();
