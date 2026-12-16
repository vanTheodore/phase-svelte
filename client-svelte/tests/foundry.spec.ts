import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
const names = ['forest', 'island', 'unsummon', 'llanowar elves', 'seven dwarves', 'relentless rats'];
const cards = Object.fromEntries(names.map(key => {
  const rows = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').trim().split('\n').map(line => JSON.parse(line));
  const card = rows.find(row => row.key === key)?.card;
  if (!card || (['forest', 'island', 'unsummon', 'llanowar elves'].includes(key) && card.legalities?.standard !== 'legal')) throw Error(`Missing fixture ${key}`);
  return [key, card];
}));

test('copy controls use engine limits across main and sideboard while basic lands remain unlimited', async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/deck-builder?create=1');
  await page.getByLabel('Deck list to import').fill('[Main]\n3 Unsummon\n24 Forest\n7 Seven Dwarves\n4 Relentless Rats\n[Sideboard]\n1 Unsummon');
  await page.getByRole('button', { name: 'Import into editor' }).click();
  const increase = page.getByRole('button', { name: 'Add one Unsummon to main' });
  await expect(increase).toBeDisabled({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Add one Forest to main' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Add one Seven Dwarves to main' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Add one Relentless Rats to main' })).toBeEnabled();
  await page.getByRole('button', { name: 'Remove one Unsummon from sideboard' }).click();
  await expect(increase).toBeEnabled();
  await increase.click();
  await expect(increase).toBeDisabled();
  await page.getByRole('button', { name: 'Add one Forest to main' }).click();
  await expect(page.getByText('25 × Forest')).toBeVisible();
});

test('saved format and deck compatibility gate engine initialization', async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.addInitScript(() => {
    localStorage.setItem('phase-deck:Incomplete', JSON.stringify({ main: [{ name: 'Forest', count: 5 }], sideboard: [], format: 'Standard' }));
    localStorage.setItem('phase-active-deck', 'Incomplete');
    (window as any).__foundry = [];
    const Native = window.Worker;
    window.Worker = class extends Native {
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.type === 'initializeGame') (window as any).__foundry.push(message);
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  });
  await page.goto('/game');
  await expect(page.getByLabel('Game format')).toHaveValue('Standard');
  await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves');
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('alert')).toContainText('Your deck', { timeout: 60_000 });
  expect(await page.evaluate(() => (window as any).__foundry)).toEqual([]);
});


test('engine search accepts type and mana filters without a text query', async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/deck-builder?create=1');
  await page.getByLabel('Card type').selectOption('Creature');
  await page.getByLabel('Maximum mana value').fill('1');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Add Llanowar Elves' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Add Unsummon' })).toHaveCount(0);
});

test('unsupported saved format is not silently substituted', async ({ page, context }) => {
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.addInitScript(() => {
    localStorage.setItem('phase-deck:Commander', JSON.stringify({ main: [{ name: 'Forest', count: 99 }], sideboard: [], commander: ['Llanowar Elves'], format: 'Commander' }));
    localStorage.setItem('phase-active-deck', 'Commander');
  });
  await page.goto('/game');
  await expect(page.getByLabel('Game format')).toHaveValue('Commander');
  await expect(page.getByLabel('Game format').locator('option:checked')).toContainText('Unsupported');
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('alert')).toContainText('not yet supported');
  await expect(page.getByRole('button', { name: 'Keep Hand' })).toHaveCount(0);
});

test('a deck incompatible with the selected format is refused before initialization', async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.addInitScript(() => {
    localStorage.setItem('phase-deck:Dwarves', JSON.stringify({ main: [{ name: 'Forest', count: 53 }, { name: 'Seven Dwarves', count: 7 }], sideboard: [], format: 'Modern' }));
    localStorage.setItem('phase-active-deck', 'Dwarves');
    (window as any).__starts = 0;
    const Native = window.Worker;
    window.Worker = class extends Native {
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.type === 'initializeGame') (window as any).__starts++;
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  });
  await page.goto('/game');
  await expect(page.getByLabel('Game format')).toHaveValue('Modern');
  await page.getByLabel('Game format').selectOption('Standard');
  await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves');
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('alert')).toContainText('Your deck', { timeout: 60_000 });
  expect(await page.evaluate(() => (window as any).__starts)).toBe(0);
});

test('a saved deck changed during validation is not used to start', async ({ page, context }) => {
  test.setTimeout(120_000);
  let release!: () => void;
  let intercepted!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { intercepted = resolve; });
  await context.route('**/card-data.json', async route => { intercepted(); await gate; await route.fulfill({ json: cards }); });
  await page.addInitScript(() => {
    localStorage.setItem('phase-deck:Concurrent', JSON.stringify({ main: [{ name: 'Forest', count: 56 }, { name: 'Llanowar Elves', count: 4 }], sideboard: [], format: 'Standard' }));
    localStorage.setItem('phase-active-deck', 'Concurrent');
    (window as any).__starts = 0;
    const Native = window.Worker;
    window.Worker = class extends Native {
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.type === 'initializeGame') (window as any).__starts++;
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  });
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves');
  try {
    await page.getByRole('button', { name: 'Start game' }).click();
    await requested;
    await page.evaluate(() => localStorage.setItem('phase-deck:Concurrent', JSON.stringify({ main: [{ name: 'Forest', count: 60 }], sideboard: [], format: 'Standard' })));
  } finally { release(); }
  await expect(page.getByRole('alert')).toContainText('changed during validation', { timeout: 60_000 });
  expect(await page.evaluate(() => (window as any).__starts)).toBe(0);
});
