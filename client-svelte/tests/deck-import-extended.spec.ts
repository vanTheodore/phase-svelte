import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const cards = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));
for (const [letter, names] of Object.entries({ c: ['chandra, torch of defiance'], l: ['lightning bolt'], d: ['daretti, ingenious iconoclast'] })) {
  const lines = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${letter}.jsonl`, import.meta.url), 'utf8').trim().split('\n');
  for (const line of lines) { const row = JSON.parse(line); if (names.includes(row.key)) cards[row.key] = row.card; }
}
async function open(page: import('@playwright/test').Page) {
  await page.goto('/my-decks'); await page.getByText('Import Deck', { exact: true }).click();
}
test('imports through a deliberately selected service', async ({ page, context }) => {
  test.setTimeout(90_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  let called = '';
  await context.route('**/proxy/import-deck?*', route => { called = route.request().url(); return route.fulfill({ body: 'Name: Remote\n4 Island\n[Sideboard]\n1 Unsummon', contentType: 'text/plain' }); });
  await open(page); await page.getByLabel('URL', { exact: true }).check();
  await page.getByLabel('Import service base URL').fill('/proxy');
  await page.getByLabel('Deck URL').fill('moxfield.com/decks/example');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Remote', exact: true })).toBeVisible({ timeout: 60_000 });
  expect(new URL(called).searchParams.get('url')).toBe('https://moxfield.com/decks/example');
});
test('offline blocks remote service and leaves library untouched', async ({ page, context }) => {
  await page.addInitScript(() => localStorage.setItem('phase-connectivity-v1', JSON.stringify({ state: { forcedOffline: true }, version: 1 })));
  let calls = 0; await context.route('**/proxy/import-deck?*', route => { calls++; return route.abort(); });
  await open(page); await page.getByLabel('URL', { exact: true }).check();
  await page.getByLabel('Import service base URL').fill('/proxy'); await page.getByLabel('Deck URL').fill('moxfield.com/decks/example');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('offline'); expect(calls).toBe(0);
});
test('real engine selects an Oathbreaker and signature spell and saves the format', async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await open(page); await page.getByLabel('Deck name').fill('Oath');
  await page.getByLabel('Set up as an Oathbreaker deck').check();
  await page.getByRole('textbox', { name: 'Paste Text', exact: true }).fill('[Commander]\n1 Chandra, Torch of Defiance (KLD) 110\n[Main]\n1 Lightning Bolt\n1 Island');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Import Oathbreaker Deck' })).toBeEnabled({ timeout: 90_000 });
  await page.getByRole('button', { name: 'Import Oathbreaker Deck' }).click();
  await expect(page.getByRole('heading', { name: 'Oath', exact: true })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Oath')!));
  expect(saved.format).toBe('Oathbreaker'); expect(saved.signature_spell).toEqual(['Lightning Bolt']);
  expect(saved.commander[0]).toMatchObject({ name: 'Chandra, Torch of Defiance', sourcePrinting: { setCode: 'kld', collectorNumber: '110' } });
});
test('profile change while awaiting confirmation prevents writing', async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await open(page); await page.getByLabel('Deck name').fill('Outdated'); await page.getByLabel('Set up as an Oathbreaker deck').check();
  await page.getByRole('textbox', { name: 'Paste Text', exact: true }).fill('1 Chandra, Torch of Defiance\n1 Lightning Bolt');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Import Oathbreaker Deck' })).toBeEnabled({ timeout: 90_000 });
  await page.evaluate(() => localStorage.setItem('phase-profile-replacement', '1'));
  await page.getByRole('button', { name: 'Import Oathbreaker Deck' }).click();
  await expect(page.getByRole('alert')).toContainText('Profile changed');
  expect(await page.evaluate(() => localStorage.getItem('phase-deck:Outdated'))).toBeNull();
});

test('cancelling an in-flight URL import ignores the late response', async ({ page, context }) => {
  test.setTimeout(90_000);
  let release!: () => void, started!: () => void;
  const seen = new Promise<void>(resolve => { started = resolve; });
  const gate = new Promise<void>(resolve => { release = resolve; });
  await context.route('**/proxy/import-deck?*', async route => { started(); await gate; await route.fulfill({ body: 'Name: Too late\n4 Island' }).catch(() => {}); });
  await open(page); await page.getByLabel('URL', { exact: true }).check();
  await page.getByLabel('Import service base URL').fill('/proxy'); await page.getByLabel('Deck URL').fill('moxfield.com/decks/example');
  await page.getByRole('button', { name: 'Import', exact: true }).click(); await seen;
  await page.getByRole('button', { name: 'Cancel import' }).click(); release();
  await expect(page.getByRole('button', { name: 'Import', exact: true })).toBeEnabled();
  expect(await page.evaluate(() => localStorage.getItem('phase-deck:Too late'))).toBeNull();
});

test('engine offers a choice between eligible Oathbreakers', async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await open(page); await page.getByLabel('Deck name').fill('Choice'); await page.getByLabel('Set up as an Oathbreaker deck').check();
  await page.getByRole('textbox', { name: 'Paste Text', exact: true }).fill('1 Chandra, Torch of Defiance\n1 Daretti, Ingenious Iconoclast\n1 Lightning Bolt');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  const select = page.getByLabel('Choose an Oathbreaker');
  await expect(select).toBeVisible({ timeout: 90_000 });
  await select.selectOption('Daretti, Ingenious Iconoclast');
  await expect(page.getByRole('button', { name: 'Import Oathbreaker Deck' })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Import Oathbreaker Deck' }).click();
  await expect(page.getByRole('heading', { name: 'Choice', exact: true })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Choice')!));
  expect(saved.commander).toEqual(['Daretti, Ingenious Iconoclast']);
});

test('rejects a list with no eligible Oathbreaker without saving', async ({ page, context }) => {
  test.setTimeout(90_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await open(page); await page.getByLabel('Deck name').fill('No commander'); await page.getByLabel('Set up as an Oathbreaker deck').check();
  await page.getByRole('textbox', { name: 'Paste Text', exact: true }).fill('1 Island\n1 Lightning Bolt');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('no eligible Oathbreaker', { timeout: 60_000 });
  expect(await page.evaluate(() => localStorage.getItem('phase-deck:No commander'))).toBeNull();
});

test('cancelling Oathbreaker setup does not save the deck', async ({ page, context }) => {
  test.setTimeout(90_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await open(page); await page.getByLabel('Deck name').fill('Cancelled'); await page.getByLabel('Set up as an Oathbreaker deck').check();
  await page.getByRole('textbox', { name: 'Paste Text', exact: true }).fill('1 Chandra, Torch of Defiance\n1 Lightning Bolt');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cancel setup' })).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Cancel setup' }).click();
  await expect(page.getByRole('textbox', { name: 'Paste Text', exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('phase-deck:Cancelled'))).toBeNull();
});
