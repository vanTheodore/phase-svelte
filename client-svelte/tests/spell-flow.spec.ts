import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
const cards = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));
// Test-only legality override: this deliberately small fixture exercises spell
// presentation, and does not claim Copy Enchantment is Standard legal.
cards['copy enchantment'].legalities = { ...cards['copy enchantment'].legalities, standard: 'legal' };

test('engine-authorized spell reaches the stack after land plays', async ({ page, context }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(10_000);
  await page.addInitScript(() => {
    const Native = window.Worker;
    (window as any).__spellTrace = [];
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) { super(url, options); this.addEventListener('message', ({ data }) => {
        const pair = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
        const state = pair?.state?.state ?? pair?.state;
        if (state?.stack) (window as any).__spellTrace.push({ stack: state.stack, phase: state.phase, turn: state.turn_number });
      }); }
    };
  });
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/game');
  await page.getByLabel('Your deck').fill('56 Island\n4 Copy Enchantment');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 60_000 });
  let cast = false;
  for (let i = 0; i < 48; i++) {
    await expect(page.getByRole('region', { name: 'Available actions' }).locator('button:enabled').first()).toBeVisible({ timeout: 30_000 });
    const spell = page.getByRole('region', { name: 'Your hand' }).locator('[data-hand-playable]').filter({ has: page.getByRole('img', { name: 'Copy Enchantment' }) }).first();
    if (await spell.isVisible()) {
      await spell.click();
      const inspection = page.getByRole('dialog', { name: 'Card inspection' });
      await inspection.locator('[data-action-type=CastSpell]').click();
      cast = true; break;
    }
    const land = page.getByRole('region', { name: 'Your hand' }).locator('[data-hand-playable]').filter({ has: page.getByRole('img', { name: 'Island' }) }).first();
    const pass = page.locator('[data-action-type=PassPriority]');
    const prior = await page.locator('[data-game-page]').getAttribute('data-snapshot');
    if (await land.isVisible()) { await land.click(); await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=PlayLand]').click(); }
    else { await expect(pass).toBeEnabled({ timeout: 30_000 }); await pass.click(); }
    await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', prior!, { timeout: 30_000 });
  }
  expect(cast, 'fixture must draw and offer Copy Enchantment within 48 decisions').toBe(true);
  await expect.poll(() => page.evaluate(() => (window as any).__spellTrace.some((snapshot: any) => snapshot.stack.length > 0)), { timeout: 30_000 }).toBe(true);
  await expect(page.getByRole('region', { name: 'Stack' })).toBeVisible({ timeout: 30_000 });
});

// Both rows below are genuine upstream fixture data, with no legality override.
test('a Standard-legal upstream creature can be cast after playing a land', async ({ page, context }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(10_000);
  const row = readFileSync(new URL('../../crates/engine/tests/fixtures/integration_cards/s.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line)).find(row => row.key === 'spectral sailor');
  expect(row?.card?.legalities?.standard).toBe('legal');
  const genuine = { island: cards.island, [row.key]: row.card };
  await page.addInitScript(() => {
    const Native = window.Worker;
    (window as any).__spellTrace = [];
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) { super(url, options); this.addEventListener('message', ({ data }) => {
        const pair = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
        const state = pair?.state?.state ?? pair?.state;
        if (state?.stack) (window as any).__spellTrace.push({ stack: state.stack, phase: state.phase, turn: state.turn_number });
      }); }
    };
  });
  await context.route('**/card-data.json', route => route.fulfill({ json: genuine }));
  await page.goto('/game');
  await page.getByLabel('Your deck').fill('56 Island\n4 Spectral Sailor');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 60_000 });
  let cast = false;
  for (let i = 0; i < 48; i++) {
    await expect(page.getByRole('region', { name: 'Available actions' }).locator('button:enabled').first()).toBeVisible({ timeout: 30_000 });
    const spell = page.getByRole('region', { name: 'Your hand' }).locator('[data-hand-playable]').filter({ has: page.getByRole('img', { name: 'Spectral Sailor' }) }).first();
    if (await spell.isVisible()) {
      await spell.click();
      const inspection = page.getByRole('dialog', { name: 'Card inspection' });
      await inspection.locator('[data-action-type=CastSpell]').click();
      cast = true; break;
    }
    const land = page.getByRole('region', { name: 'Your hand' }).locator('[data-hand-playable]').filter({ has: page.getByRole('img', { name: 'Island' }) }).first();
    const pass = page.locator('[data-action-type=PassPriority]');
    const prior = await page.locator('[data-game-page]').getAttribute('data-snapshot');
    if (await land.isVisible()) { await land.click(); await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=PlayLand]').click(); }
    else { await expect(pass).toBeEnabled({ timeout: 30_000 }); await pass.click(); }
    await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', prior!, { timeout: 30_000 });
  }
  expect(cast, 'fixture must draw and offer Spectral Sailor within 48 decisions').toBe(true);
  await expect.poll(() => page.evaluate(() => (window as any).__spellTrace.some((snapshot: any) => snapshot.stack.length > 0)), { timeout: 30_000 }).toBe(true);
  await expect(page.getByRole('region', { name: 'Stack' })).toBeVisible({ timeout: 30_000 });
  // Continue with the original engine until the creature actually resolves;
  // observing a stack object alone is not proof of resolution.
  const battlefield = page.getByRole('region', { name: 'Permanents' });
  for (let i = 0; i < 12 && !await battlefield.getByRole('button', { name: 'Inspect Spectral Sailor' }).isVisible(); i++) {
    const pass = page.locator('[data-action-type=PassPriority]');
    await expect(pass).toBeEnabled({ timeout: 30_000 });
    const prior = await page.locator('[data-game-page]').getAttribute('data-snapshot');
    await pass.click();
    await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', prior!, { timeout: 30_000 });
  }
  await expect(battlefield.getByRole('button', { name: 'Inspect Spectral Sailor' })).toBeVisible({ timeout: 30_000 });
});
