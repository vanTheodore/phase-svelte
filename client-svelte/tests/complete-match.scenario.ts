import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
// Original Island fixture. No card, legality, game state, RNG or engine mutation.
const cards = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));

test('two original Island decks reach a natural result against the original AI', async ({ page, context }) => {
  test.setTimeout(1_200_000);
  page.setDefaultTimeout(10_000);
  await page.addInitScript(() => {
    const Native = window.Worker;
    (window as any).__terminal = null;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) { super(url, options); this.addEventListener('message', ({ data }) => {
        const pair = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
        const state = pair?.state?.state ?? pair?.state;
        if (state?.waiting_for?.type === 'GameOver') (window as any).__terminal = { winner: state.waiting_for.data.winner, turn: state.turn_number };
      }); }
    };
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', priorityPassingMode: 'FullControl', phaseStops: [], animationSpeedMultiplier: 0, masterVolume: 0, sfxVolume: 0, musicVolume: 0 } }));
  });
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByLabel('Game seed').fill(process.env.PHASE_MATCH_SEED ?? '117');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand' }).click({ timeout: 60_000 });
  let discards = 0;
  for (let i = 0; i < 500; i++) {
    if (await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible()) break;
    if (await page.locator('[data-pending-decision]').isVisible()) throw new Error('A required decision is not yet ported; the match cannot continue.');
    const discard = page.getByRole('dialog', { name: 'Discard' });
    const land = page.locator('[data-hand-playable]').first();
    const turn = page.locator('[data-pass-turn]');
    const pass = page.locator('[data-action-type=PassPriority]');
    await expect.poll(async () => (await discard.isVisible()) || (await land.isVisible()) || (await turn.isVisible()) || (await pass.isVisible()) || (await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible()) || (await page.locator('[data-pending-decision]').isVisible()), { timeout: 30_000 }).toBe(true);
    if (await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible()) break;
    if (await page.locator('[data-pending-decision]').isVisible()) throw new Error('A required decision is not yet ported; the match cannot continue.');
    const previous = await page.locator('[data-game-page]').getAttribute('data-snapshot');
    try {
      if (await discard.isVisible()) {
        const confirm = discard.locator('[data-confirm-discard]');
        for (const card of await discard.locator('[data-discard-card]').all()) {
          if (await confirm.isEnabled()) break;
          await card.click();
        }
        await expect(confirm).toBeEnabled();
        await confirm.click();
        discards++;
      } else if (await land.isVisible()) {
        await land.click({ timeout: 3000 });
        const modal = page.getByRole('dialog', { name: 'Card inspection' });
        await modal.locator('[data-action-type=PlayLand]').click({ timeout: 3000 });
      } else if (await turn.isVisible()) await turn.click({ timeout: 3000 });
      else await pass.click({ timeout: 3000 });
    } catch (error) {
      // A newer authoritative frame may replace the offered control while the
      // pointer is moving. Never force the stale click; retry only on new data.
      if ((await page.locator('[data-game-page]').getAttribute('data-snapshot')) === previous) throw error;
      continue;
    }
    await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', previous!, { timeout: 30_000 });
    console.log(`decision ${i}, turn ${await page.locator('[data-game-page]').getAttribute('data-turn')}`);
  }
  expect(discards).toBeGreaterThan(0);
  const result = page.getByRole('dialog', { name: 'GAME OVER' });
  await expect(result).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => (window as any).__terminal), { timeout: 30_000 }).not.toBeNull();
  const terminal = await page.evaluate(() => (window as any).__terminal as { winner: number | null; turn: number });
  const outcome = terminal.winner === null ? 'DRAW' : terminal.winner === 0 ? 'VICTORY' : 'DEFEAT';
  await expect(result.getByRole('heading', { name: outcome })).toBeVisible();
  console.log(`engine result ${outcome}, turn ${terminal.turn}, ${discards} discards`);
  await result.getByRole('button', { name: 'Close session' }).click();
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
  // The upstream save worker is document-lifetime and must not be killed while
  // an admitted save may be in flight. All game/AI workers must retire.
  await expect.poll(() => page.workers().filter(worker => !worker.url().includes('gamePersistenceWorker')).map(worker => worker.url()), { timeout: 30_000 }).toEqual([]);
  console.log('document-lifetime workers', page.workers().map(worker => worker.url()));
});
