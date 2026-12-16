import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
// Unmodified upstream fixture and original WASM/AI.
const cards = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));

test('cleanup discard binds issued choices, confirms once, and continues the genuine game', async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', priorityPassingMode: 'FullControl', phaseStops: [], animationSpeedMultiplier: 0 } })));
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand' }).click({ timeout: 60_000 });
  const modal = page.getByRole('dialog', { name: 'Discard' });
  for (let i = 0; i < 20 && !await modal.isVisible(); i++) {
    const land = page.locator('[data-hand-playable]').first();
    const turn = page.locator('[data-pass-turn]');
    const pass = page.locator('[data-action-type=PassPriority]');
    await expect.poll(async () => await modal.isVisible() || await land.isVisible() || await turn.isVisible() || await pass.isVisible(), { timeout: 30_000 }).toBe(true);
    if (await modal.isVisible()) break;
    const before = await page.locator('[data-game-page]').getAttribute('data-snapshot');
    try {
      if (await land.isVisible()) {
        await land.click({ timeout: 3000 });
        await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=PlayLand]').click({ timeout: 3000 });
      } else if (await turn.isVisible()) await turn.click({ timeout: 3000 });
      else await pass.click({ timeout: 3000 });
    } catch (error) {
      if ((await page.locator('[data-game-page]').getAttribute('data-snapshot')) === before) throw error;
      continue;
    }
    await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', before!, { timeout: 30_000 });
  }
  await expect(modal).toBeVisible();
  await expect(modal.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Shift+Tab');
  await expect(modal.locator(':focus')).toHaveCount(1);
  // Cleanup has no offered cancel action.
  await page.keyboard.press('Escape');
  await expect(modal).toBeVisible();
  const confirm = modal.locator('[data-confirm-discard]');
  const candidates = modal.locator('[data-discard-card]');
  await expect(candidates).toHaveCount(8);
  await expect(confirm).toBeDisabled();
  await candidates.first().click();
  await expect(confirm).toBeEnabled();
  await expect(candidates.nth(1)).toBeDisabled();
  await candidates.first().click();
  await expect(confirm).toBeDisabled();
  await candidates.first().click();
  // Synchronously delivered double click tests the UI's in-flight guard.
  await confirm.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect(modal).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('[data-player-zones="0"] [data-zone="graveyard"]')).toHaveAttribute('aria-label', 'Graveyard (1)', { timeout: 30_000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect.poll(async () => Number(await page.locator('[data-game-page]').getAttribute('data-turn')), { timeout: 30_000 }).toBeGreaterThan(3);
  await page.getByRole('button', { name: 'Close session' }).click();
  await expect.poll(() => page.workers().filter(worker => !worker.url().includes('gamePersistenceWorker')).length, { timeout: 30_000 }).toBe(0);
});
