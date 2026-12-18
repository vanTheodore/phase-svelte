import { expect, test, type Browser } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { detectAndParseDeck } from '../../client/src/services/deckParser';
const deck = detectAndParseDeck('[Main]\n2 Island\n4 Forest\n[Sideboard]\n1 Unsummon');
function card(key: string) { return readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(s => JSON.parse(s)).find(r => r.key === key).card; }
const cards = Object.fromEntries(['island', 'forest', 'unsummon'].map(key => [key, card(key)]));
async function exportFrom(browser: Browser, react: boolean) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  await page.addInitScript(deck => {
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', masterVolume: 0, sfxVolume: 0, musicVolume: 0, animationSpeedMultiplier: 0 } }));
    localStorage.setItem('phase-deck:Fixture Deck', JSON.stringify(deck));
    localStorage.setItem('phase-active-deck', 'Fixture Deck');
  }, deck);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await context.route('**/scryfall-data.json', route => route.fulfill({ json: {} }));
  await context.route('**/scryfall-sets.json', route => route.fulfill({ json: {} }));
  await page.goto(react ? 'http://127.0.0.1:4181/deck-builder?deck=Fixture%20Deck' : 'http://127.0.0.1:4180/my-decks');
  const trigger = page.getByRole('button', { name: 'Export deck' });
  await expect(trigger).toBeEnabled({ timeout: 60_000 }); await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Export Deck' }); await expect(dialog).toBeVisible();
  await dialog.screenshot({ path: test.info().outputPath(react ? 'react-export.png' : 'svelte-export.png'), animations: 'disabled' });
  const textbox = dialog.getByRole('textbox');
  const dck = await textbox.inputValue(); await dialog.getByRole('button', { name: 'MTGA' }).click();
  const mtga = await textbox.inputValue(); await dialog.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Copied!' })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  await dialog.getByRole('button', { name: 'Close', exact: true }).click(); await expect(dialog).toHaveCount(0);
  await context.close(); return { dck, mtga, copied };
}
test('React and Svelte export the same persisted deck in both formats', async ({ browser }) => {
  test.setTimeout(180_000);
  const svelte = await exportFrom(browser, false); const react = await exportFrom(browser, true);
  expect(react).toEqual(svelte);
});
