import { expect, test, type Browser } from '@playwright/test';
import { readFileSync } from 'node:fs';
const cards = Object.fromEntries(['forest', 'unsummon'].map(key => {
  const rows = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').trim().split('\n').map(line => JSON.parse(line));
  const card = rows.find(row => row.key === key)?.card;
  if (!card || card.legalities?.standard !== 'legal') throw Error(`Missing Standard fixture ${key}`);
  return [key, card];
}));
async function edit(browser: Browser, react: boolean) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', masterVolume: 0, sfxVolume: 0, musicVolume: 0, animationSpeedMultiplier: 0 } }));
    if (!localStorage.getItem('phase-deck:Copy fixture')) localStorage.setItem('phase-deck:Copy fixture', JSON.stringify({ main: [{ name: 'Forest', count: 24 }, { name: 'Unsummon', count: 3 }], sideboard: [{ name: 'Unsummon', count: 1 }], format: 'Standard' }));
  });
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await context.route('**/scryfall-data.json', route => route.fulfill({ json: {} }));
  await context.route('**/scryfall-sets.json', route => route.fulfill({ json: {} }));
  await page.goto(`http://127.0.0.1:${react ? 4181 : 4180}/deck-builder?deck=Copy%20fixture`);
  if (react) {
    await expect(page.getByRole('button', { name: 'Unsummon is at the copy limit' })).toBeDisabled({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Sideboard (1)', exact: true }).click();
    await page.getByRole('button', { name: 'Remove one Unsummon' }).click();
    await page.getByRole('button', { name: /^Main \(/ }).click();
    await page.getByRole('button', { name: 'Add one Unsummon' }).click();
    await expect(page.getByRole('button', { name: 'Unsummon is at the copy limit' })).toBeDisabled();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
  } else {
    const plus = page.getByRole('button', { name: 'Add one Unsummon to main' });
    await expect(plus).toBeDisabled({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Remove one Unsummon from sideboard' }).click();
    await expect(plus).toBeEnabled(); await plus.click();
    await expect(plus).toBeDisabled();
    await page.getByRole('button', { name: 'Save deck' }).click();
  }
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Copy fixture')!).main.find((entry: any) => entry.name === 'Unsummon')?.count), { timeout: 60_000 }).toBe(4);
  await page.reload();
  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Copy fixture')!));
  await context.close(); return persisted;
}
test('React and Svelte enforce the same engine copy limit across sections and persist the edit', async ({ browser }) => {
  test.setTimeout(180_000);
  const svelte = await edit(browser, false);
  const react = await edit(browser, true);
  expect(react).toEqual(svelte);
});
