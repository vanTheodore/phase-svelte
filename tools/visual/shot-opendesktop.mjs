// /open-desktop parity probe (React :5180 vs Svelte :5173).
// Cases: valid phase:// hand-off link (+multiplayer browser fallback) and an
// invalid `to`. Facts: panel text, buttons, fallback href, history marking.
// Screenshots via CDP (Playwright's screenshot hangs on infinite CSS animations).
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

const VALID_TO = "phase://open?path=/multiplayer?code=ABCD";
const facts = (page) =>
  page.evaluate(() => {
    const panel = document.querySelector(".surface-card");
    const links = [...document.querySelectorAll("a")].map((a) => ({
      text: a.textContent.trim(),
      href: a.getAttribute("href"),
    }));
    return {
      panelText: panel ? panel.innerText : null,
      links,
      handOffMarked:
        history.state?.desktopHandOff === true ||
        history.state?.usr?.desktopHandOff === true,
    };
  });

const out = {};
for (const [name, base] of [
  ["react", "http://localhost:5180"],
  ["svelte", "http://localhost:5173"],
]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${base}/open-desktop?to=${encodeURIComponent(VALID_TO)}`, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(600);
  out[`${name}Valid`] = await facts(page);
  await cdpShot(page, `tools/visual/shots/${name}-opendesktop.png`);

  await page.goto(`${base}/open-desktop?to=https%3A%2F%2Fevil.example%2Fx`, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(300);
  out[`${name}Invalid`] = await facts(page);
  await cdpShot(page, `tools/visual/shots/${name}-opendesktop-invalid.png`);
  await page.close();
}
await browser.close();
fs.writeFileSync("tools/visual/shots/opendesktop-facts.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
