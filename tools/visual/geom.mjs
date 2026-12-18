/** Extract geometry + key computed styles for landmark elements from both
 *  apps and print a JSON report for diffing (no eyeballing needed). */
import chromium from "@sparticuz/chromium";
import { chromium as pw } from "playwright-core";

const LD = "/tmp/al2023/lib";

const PROBE = () => {
  const pick = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      bg: cs.backgroundColor,
      color: cs.color,
      font: cs.fontFamily.slice(0, 40),
      size: cs.fontSize,
      radius: cs.borderRadius,
    };
  };
  const byText = (sel, text) =>
    [...document.querySelectorAll(sel)].find((e) => e.textContent.trim().startsWith(text));
  const out = {};
  out.nav = pick(document.querySelector("nav"));
  out.homeBtn = pick(byText("nav button, nav a", "Home"));
  out.playNav = pick(byText("nav button, nav a", "Play"));
  out.whatsNew = pick(byText("nav button, nav a", "What's New"));
  out.settings = pick(byText("nav button, nav a", "Settings"));
  out.masthead = pick(document.querySelector("header, .masthead, [class*=masthead]"));
  out.wordmark = pick(document.querySelector("h1, [class*=wordmark]"));
  out.tagline = pick(byText("p, div", "An open-source"));
  out.tile1 = pick(byText("button, a, div[class*=tile], article", "Play vs AI"));
  out.tile2 = pick(byText("button, a, div[class*=tile], article", "Play Online"));
  out.tile3 = pick(byText("button, a, div[class*=tile], article", "Draft"));
  out.activeDeck = pick(byText("div, section, span", "ACTIVE DECK")?.parentElement);
  out.loadState = pick(byText("button", "Load Game State"));
  out.alpha = pick(byText("div, p, span", "Early Alpha"));
  out.footer = pick(byText("p, div", "phase.rs is a non-commercial"));
  out.madeWith = pick(byText("div, p, span", "made with"));
  out.social = pick(document.querySelector("header a, [class*=social] a, [class*=SocialBar]"));
  out.chrome = pick(document.querySelector("[class*=chrome], [class*=Chrome]"));
  out.bodyBg = getComputedStyle(document.body).backgroundColor;
  out.doc = [document.documentElement.clientWidth, document.documentElement.clientHeight];
  return out;
};

async function probe(url) {
  const browser = await pw.launch({
    executablePath: await chromium.executablePath(),
    args: chromium.args,
    headless: true,
    env: { ...process.env, LD_LIBRARY_PATH: LD },
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    await page.goto(url, { waitUntil: "load", timeout: 30000 });
    await page.waitForTimeout(2500);
    return await page.evaluate(PROBE);
  } finally {
    await browser.close();
  }
}

const react = await probe("http://localhost:5180/");
const svelte = await probe("http://localhost:5173/");

const lines = [];
for (const key of Object.keys(react)) {
  const a = JSON.stringify(react[key]);
  const b = JSON.stringify(svelte[key]);
  if (a === b) {
    lines.push(`SAME  ${key}: ${a}`);
  } else {
    lines.push(`DIFF  ${key}:\n   react: ${a}\n   svelte: ${b}`);
  }
}
console.log(lines.join("\n"));
