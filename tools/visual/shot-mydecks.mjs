// /my-decks parity probe (React :5180 vs Svelte :5173).
// Fresh profile: manage chrome (heading, tabs, toolbar) + entry tiles + empty
// state, then the Subscriptions tab empty state. Screenshots via CDP.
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
    const h2 = document.querySelector("h2");
    const group = document.querySelector('[role="group"]');
    const buttons = [...document.querySelectorAll("button")];
    const tiles = [...document.querySelectorAll("button.group")].map((b) =>
      b.textContent.trim(),
    );
    const emptyBox = [...document.querySelectorAll("div")].find(
      (d) =>
        d.className.includes("rounded-[20px]") &&
        d.className.includes("border-dashed"),
    );
    const selects = [...document.querySelectorAll('[role="combobox"], button')].map((b) =>
      b.textContent.trim(),
    );
    return {
      heading: txt(h2),
      tabGroupLabel: group?.getAttribute("aria-label"),
      tabs: group ? [...group.querySelectorAll("button")].map(txt) : [],
      pressed: group
        ? [...group.querySelectorAll("button")].map((b) =>
            b.getAttribute("aria-pressed"),
          )
        : [],
      createNew: buttons.some((b) => txt(b) === "Create New"),
      formatLabel: selects.includes("Format"),
      entryTiles: tiles,
      emptyText: emptyBox ? emptyBox.innerText : null,
    };
  });

const out = {};
for (const [name, base] of [
  ["react", "http://localhost:5180"],
  ["svelte", "http://localhost:5173"],
]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${base}/my-decks`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  out[`${name}Decks`] = await facts(page);
  await cdpShot(page, `tools/visual/shots/${name}-mydecks.png`);

  // Subscriptions tab: click the 2nd tab button in the group.
  await page.evaluate(() => {
    const group = document.querySelector('[role="group"]');
    group?.querySelectorAll("button")[1]?.click();
  });
  await page.waitForTimeout(300);
  out[`${name}Subs`] = await facts(page);
  await cdpShot(page, `tools/visual/shots/${name}-mydecks-subs.png`);
  await page.close();
}
await browser.close();
fs.writeFileSync("tools/visual/shots/mydecks-facts.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
