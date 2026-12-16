import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
const cards = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));
// Test-only legality override: this deliberately small fixture exercises spell
// presentation, and does not claim Copy Enchantment is Standard legal.
cards['copy enchantment'].legalities = { ...cards['copy enchantment'].legalities, standard: 'legal' };

test('engine-authorized spell reaches the stack after land plays', async ({ page, context }) => {
  test.setTimeout(180_000);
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
  await page.getByRole('button', { name: 'Mulligan: Keep', exact: true }).click({ timeout: 60_000 });
  let cast = false;
  for (let i = 0; i < 48; i++) {
    await expect(page.getByRole('region', { name: 'Available actions' }).locator('button:enabled').first()).toBeVisible({ timeout: 30_000 });
    const spell = page.getByRole('button', { name: 'CastSpell: Copy Enchantment', exact: true }).first();
    if (await spell.isVisible()) {
      await page.getByRole('region', { name: 'Your hand' }).getByRole('button', { name: 'Inspect Copy Enchantment' }).click();
      const inspection = page.getByRole('dialog', { name: 'Card inspection' });
      await inspection.getByRole('button', { name: 'CastSpell: Copy Enchantment', exact: true }).click();
      cast = true; break;
    }
    const land = page.getByRole('button', { name: /PlayLand: Island/ }).first();
    const pass = page.getByRole('button', { name: 'PassPriority', exact: true });
    const prior = await page.getByText(/^Snapshot /).innerText();
    if (await land.isVisible()) await land.click();
    else { await expect(pass).toBeEnabled({ timeout: 30_000 }); await pass.click(); }
    await expect(page.getByText(/^Snapshot /)).not.toHaveText(prior, { timeout: 30_000 });
  }
  expect(cast, 'fixture must draw and offer Copy Enchantment within 48 decisions').toBe(true);
  await expect.poll(() => page.evaluate(() => (window as any).__spellTrace.some((snapshot: any) => snapshot.stack.length > 0)), { timeout: 30_000 }).toBe(true);
  await expect(page.getByRole('region', { name: 'Stack' })).toBeVisible({ timeout: 30_000 });
});
