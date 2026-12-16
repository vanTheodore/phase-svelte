import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { formatMetadata } from '../../client/src/data/formatRegistry';
import { detectAndParseDeck, expandParsedDeck } from '../../client/src/services/deckParser';
const names = ['island', 'forest', 'spectral sailor', 'giant growth', 'unsummon', 'llanowar elves'];
const cards = Object.fromEntries(names.map(key => {
  const rows = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').trim().split('\n').map(line => JSON.parse(line));
  const card = rows.find(row => row.key === key)?.card;
  if (!card || card.legalities?.standard !== 'legal') throw Error(`Missing Standard fixture ${key}`);
  return [key, card];
}));

test('create, edit, reload, duplicate and start the persisted mixed deck', async ({ page, context }) => {
  test.setTimeout(240_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.addInitScript(() => {
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', animationSpeedMultiplier: 0, masterVolume: 0, sfxVolume: 0, musicVolume: 0 } }));
    (window as any).__forge = { initializations: [] };
    const Native = window.Worker;
    window.Worker = class extends Native {
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.type === 'initializeGame') (window as any).__forge.initializations.push(message);
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  });
  await page.goto('/');
  await page.getByRole('link', { name: /Decks —/ }).click();
  await page.getByRole('link', { name: 'Create deck' }).click();
  await page.getByLabel('Deck name').fill('Forge mixed');
  await page.getByLabel('Deck list to import').fill('24 Island\n24 Forest\n4 Spectral Sailor\n4 Giant Growth\n4 Unsummon');
  await page.getByRole('button', { name: 'Import into editor' }).click();
  await expect(page.getByText('Main deck · 60 cards')).toBeVisible();
  await page.getByRole('button', { name: 'Save deck' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible({ timeout: 60_000 });
  await page.reload();
  // Reload a saved deck through the library rather than an implicit autosave.
  await page.goto('/my-decks');
  const tile = page.locator('li').filter({ has: page.getByRole('heading', { name: 'Forge mixed', exact: true }) });
  await tile.getByRole('link', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Remove one Island from main' }).click();
  await page.getByRole('button', { name: 'Add one Forest to main' }).click();
  await page.getByRole('button', { name: 'Save deck' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible({ timeout: 60_000 });
  await page.goto('/my-decks');
  await tile.getByRole('button', { name: 'Duplicate' }).click();
  await expect(page.getByRole('heading', { name: 'Forge mixed copy' })).toBeVisible();
  await tile.getByRole('button', { name: 'Set active' }).click();
  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Forge mixed')!));
  expect(persisted.main.find((row: any) => row.name === 'Island').count).toBe(23);
  expect(persisted.main.find((row: any) => row.name === 'Forest').count).toBe(25);
  expect(await page.evaluate(() => localStorage.getItem('phase-active-deck'))).toBe('Forge mixed');
  await page.getByRole('link', { name: 'Game setup' }).click();
  await expect(page.getByLabel('Saved deck')).toHaveValue('Forge mixed');
  await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves');
  await expect(page.getByLabel('Game format')).toHaveValue('Standard');
  await page.getByLabel('AI difficulty').selectOption('Hard');
  await page.getByLabel('First player').selectOption('play');
  await page.getByLabel('Loop detection').selectOption('Interactive');
  await page.getByLabel('Game seed').fill('23');
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('button', { name: 'Keep Hand', exact: true })).toBeVisible({ timeout: 90_000 });
  const initialized = await page.evaluate(() => (window as any).__forge.initializations.at(-1));
  expect(Object.keys(initialized).sort()).toEqual(['acceptedRegistrations', 'deckData', 'draftSessionMinDeckSize', 'firstPlayer', 'formatConfig', 'id', 'matchConfig', 'playerCount', 'seed', 'type']);
  expect(initialized.type).toBe('initializeGame');
  expect(typeof initialized.id).toBe('number');
  expect(initialized.draftSessionMinDeckSize).toBeUndefined();
  expect(initialized.acceptedRegistrations).toBeUndefined();
  expect(initialized.seed).toBe(23);
  expect(initialized.formatConfig).toEqual(formatMetadata('Standard')!.default_config);
  expect(initialized.matchConfig).toEqual({ match_type: 'Bo1', loop_detection: { type: 'Interactive' } });
  expect(initialized.playerCount).toBe(2);
  expect(initialized.firstPlayer).toBe(0);
  expect(initialized.deckData).toEqual({ player: expandParsedDeck(persisted), opponent: expandParsedDeck(detectAndParseDeck('56 Forest\n4 Llanowar Elves')), ai_decks: [], ai_difficulties: ['Hard'] });
  expect(initialized.deckData.player.main_deck.filter((name: string) => name === 'Island')).toHaveLength(23);
  expect(initialized.deckData.player.main_deck.filter((name: string) => name === 'Forest')).toHaveLength(25);
  expect(initialized.deckData.player.main_deck.filter((name: string) => name === 'Spectral Sailor')).toHaveLength(4);
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click();
  const game = page.locator('[data-game-page]');
  await expect(game).toBeVisible();
  const pass = page.locator('[data-action-type=PassPriority]');
  await expect(pass).toBeEnabled({ timeout: 60_000 });
  const before = await game.getAttribute('data-snapshot');
  await pass.click();
  await expect(game).not.toHaveAttribute('data-snapshot', before!, { timeout: 60_000 });
});

test('engine search and compatibility use the supplied card database', async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/deck-builder?create=1');
  await page.getByLabel('Search cards').fill('Llanowar');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Add Llanowar Elves' })).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Add Llanowar Elves' }).click();
  await expect(page.getByText('Main deck · 1 cards')).toBeVisible();
  await page.getByRole('button', { name: 'Check deck' }).click();
  await expect(page.getByText(/Selected format:/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Selected format: not compatible')).toBeVisible();
});

test('stale editors refuse overwrite and active deck deletion clears selection', async ({ page, context }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('phase-deck:Shared')) localStorage.setItem('phase-deck:Shared', JSON.stringify({ main: [{ name: 'Forest', count: 3 }], sideboard: [], format: 'Standard' })); });
  await page.goto('/deck-builder?deck=Shared');
  await expect(page.getByRole('button', { name: 'Add one Forest to main' })).toBeVisible();
  await page.evaluate(() => localStorage.setItem('phase-deck:Shared', JSON.stringify({ main: [{ name: 'Island', count: 4 }], sideboard: [], format: 'Standard' })));
  await page.getByRole('button', { name: 'Add one Forest to main' }).click();
  await page.getByRole('button', { name: 'Save deck' }).click();
  await expect(page.getByRole('alert')).toContainText('changed', { timeout: 60_000 });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Shared')!).main)).toEqual([{ name: 'Island', count: 4 }]);
  // Ignore the unsaved-editor navigation warning for the deliberate discard.
  page.on('dialog', dialog => dialog.accept());
  await page.goto('/my-decks');
  const tile = page.locator('li').filter({ has: page.getByRole('heading', { name: 'Shared', exact: true }) });
  await tile.getByRole('button', { name: 'Set active' }).click();
  await tile.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { name: 'Shared', exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('phase-active-deck'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('phase-deck:Shared'))).toBeNull();
});
