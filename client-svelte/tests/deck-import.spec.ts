import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { detectAndParseDeck } from '../../client/src/services/deckParser';

const cards: unknown = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));
const original = JSON.stringify({ main: [{ name: 'Forest', count: 1 }], sideboard: [] });
const deckText = 'Deck\n4 Island (M21) 265\n2 Forest\n\nSideboard\n1 Unsummon';

async function open(page: import('@playwright/test').Page) {
  await page.goto('/my-decks');
  await page.getByText('Import Deck', { exact: true }).click();
}

for (const width of [1280, 390]) {
  test(`pasted MTGA deck keeps printings and selects a free name at ${width}px`, async ({ page, context }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 844 });
    await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
    await page.addInitScript(data => localStorage.setItem('phase-deck:Blue', data), original);
    await open(page);
    await page.getByLabel('Deck name').fill('Blue');
    await page.getByRole('textbox', { name: 'Paste Text', exact: true }).fill(deckText);
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Blue 2', exact: true })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('status').filter({ hasText: 'Blue 2' })).toBeVisible();
    const state = await page.evaluate(() => ({ original: localStorage.getItem('phase-deck:Blue'), imported: JSON.parse(localStorage.getItem('phase-deck:Blue 2')!), meta: JSON.parse(localStorage.getItem('phase-deck-metadata')!) }));
    expect(state.original).toBe(original);
    expect(state.imported).toEqual(JSON.parse(JSON.stringify(detectAndParseDeck(deckText))));
    expect(state.meta['Blue 2'].addedAt).toBeGreaterThan(0);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Blue 2', exact: true })).toBeVisible();
  });
}

test('file import preserves an explicit commander and sideboard', async ({ page, context }) => {
  test.setTimeout(90_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await open(page);
  await page.getByLabel('From File').check();
  const text = '[Commander]\n1 Spectral Sailor\n[Main]\n4 Island\n[Sideboard]\n1 Unsummon';
  await page.getByLabel('Choose File').setInputFiles({ name: 'Sailor.dck', mimeType: 'text/plain', buffer: Buffer.from(text) });
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  // A single explicit commander supplies the same derived name as React; the file is only a fallback.
  await expect(page.getByRole('heading', { name: 'Spectral Sailor Deck', exact: true })).toBeVisible({ timeout: 60_000 });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Spectral Sailor Deck')!));
  expect(saved).toEqual(JSON.parse(JSON.stringify(detectAndParseDeck(text))));
});

test('rejects empty, excessive and oversized imports without writing decks', async ({ page }) => {
  await open(page);
  const input = page.getByRole('textbox', { name: 'Paste Text', exact: true });
  await input.fill('# only comments'); await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('No cards found');
  await input.fill('10001 Forest'); await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('excessive');
  await page.getByLabel('From File').check();
  await page.getByLabel('Choose File').setInputFiles({ name: 'large.txt', mimeType: 'text/plain', buffer: Buffer.alloc(1024 * 1024 + 1, 32) });
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('1 MiB');
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('phase-deck:')))).toEqual([]);
});

test('queued import refuses publication after profile replacement', async ({ page, context }) => {
  test.setTimeout(90_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await open(page);
  await page.getByLabel('Deck name').fill('Queued');
  await page.getByRole('textbox', { name: 'Paste Text', exact: true }).fill('4 Island');
  await page.evaluate(async () => {
    await new Promise<void>(ready => { void navigator.locks.request('phase-saved-deck-library', async () => {
      await new Promise<void>(release => { (window as any).__releaseImportLock = () => { localStorage.setItem('phase-profile-replacement', '1'); release(); }; ready(); });
    }); });
  });
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await navigator.locks.query()).pending?.some(lock => lock.name === 'phase-saved-deck-library')), { timeout: 60_000 }).toBe(true);
  await page.evaluate(() => (window as any).__releaseImportLock());
  await expect(page.getByRole('alert')).toContainText('Profile changed');
  expect(await page.evaluate(() => localStorage.getItem('phase-deck:Queued'))).toBeNull();
});

test('queued import chooses its name after another writer releases the lock', async ({ page, context }) => {
  test.setTimeout(90_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await open(page);
  await page.getByLabel('Deck name').fill('Race');
  await page.getByRole('textbox', { name: 'Paste Text', exact: true }).fill('4 Island');
  await page.evaluate(async data => {
    await new Promise<void>(ready => { void navigator.locks.request('phase-saved-deck-library', async () => {
      await new Promise<void>(release => { (window as any).__releaseImportLock = () => { localStorage.setItem('phase-deck:Race', data); release(); }; ready(); });
    }); });
  }, original);
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await navigator.locks.query()).pending?.some(lock => lock.name === 'phase-saved-deck-library')), { timeout: 60_000 }).toBe(true);
  await page.evaluate(() => (window as any).__releaseImportLock());
  await expect(page.getByRole('heading', { name: 'Race 2', exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('phase-deck:Race'))).toBe(original);
});

test('uses the filename as a fallback and keeps explicit deck names ahead of it', async ({ page, context }) => {
  test.setTimeout(90_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await open(page);
  await page.getByLabel('From File').check();
  const file = page.getByLabel('Choose File');
  await file.setInputFiles({ name: 'Forest list.txt', mimeType: 'text/plain', buffer: Buffer.from('4 Forest\n[Sideboard]\n1 Island') });
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Forest list', exact: true })).toBeVisible({ timeout: 60_000 });
  await file.setInputFiles({ name: 'ignored.dck', mimeType: 'text/plain', buffer: Buffer.from('Name: Real name\n4 Forest\n[Sideboard]\n1 Island') });
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Real name', exact: true })).toBeVisible();
});

test('leaving the page while an import waits for the lock prevents publication', async ({ page, context }) => {
  test.setTimeout(90_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await open(page);
  await page.getByLabel('Deck name').fill('Abandoned');
  await page.getByRole('textbox', { name: 'Paste Text', exact: true }).fill('4 Island');
  await page.evaluate(async () => {
    await new Promise<void>(ready => { void navigator.locks.request('phase-saved-deck-library', async () => {
      await new Promise<void>(release => { (window as any).__releaseImportLock = release; ready(); });
    }); });
  });
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await navigator.locks.query()).pending?.some(lock => lock.name === 'phase-saved-deck-library')), { timeout: 60_000 }).toBe(true);
  await page.getByRole('link', { name: 'Home', exact: true }).first().click();
  // A click can resolve before SvelteKit completes navigation (especially on a cold page).
  await expect(page).toHaveURL(/\/$/);
  await page.evaluate(() => (window as any).__releaseImportLock());
  await expect.poll(() => page.evaluate(async () => (await navigator.locks.query()).pending?.filter(lock => lock.name === 'phase-saved-deck-library').length)).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem('phase-deck:Abandoned'))).toBeNull();
});

test('canonicalizes recognized names with the original engine and preserves unknown names', async ({ page, context }) => {
  test.setTimeout(90_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await open(page);
  await page.getByLabel('Deck name').fill('Canonical');
  await page.getByRole('textbox', { name: 'Paste Text', exact: true }).fill('4 island\n1 Made-up Card\n[Sideboard]\n1 Unsummon');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Canonical', exact: true })).toBeVisible({ timeout: 60_000 });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Canonical')!));
  expect(saved.main).toEqual([{ count: 4, name: 'Island' }, { count: 1, name: 'Made-up Card' }]);
});

test('when the local card database is unavailable import retains the parsed names', async ({ page, context }) => {
  test.setTimeout(90_000);
  await context.route('**/card-data.json', route => route.abort());
  await open(page);
  await page.getByLabel('Deck name').fill('Unverified');
  await page.getByRole('textbox', { name: 'Paste Text', exact: true }).fill('4 island\n[Sideboard]\n1 Unsummon');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Unverified', exact: true })).toBeVisible({ timeout: 60_000 });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Unverified')!));
  expect(saved.main).toEqual([{ count: 4, name: 'island' }]);
});
