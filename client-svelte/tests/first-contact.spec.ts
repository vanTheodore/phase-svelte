import { expect, test } from '@playwright/test';

// Small upstream-style test database, NOT the generated production catalog.
// This only exercises the integration path; it is not First Contact certification.
import { readFileSync } from 'node:fs';
const fixture: Record<string, unknown> = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));

test('opens and closes a local WASM game with a minimal test database', async ({ page, context }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const workers: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('worker', worker => workers.push(worker.url()));
  await context.route('**/card-data.json', route => route.fulfill({ json: fixture }));
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('button', { name: 'Close session' })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole('region', { name: 'Your hand' })).toBeVisible();
  await page.getByRole('button', { name: 'Mulligan: Keep', exact: true }).first().click();
  await expect(page.getByRole('button', { name: /PlayLand: Island/ }).first()).toBeVisible({ timeout: 30_000 });
  const before = await page.getByText(/^Snapshot /).innerText();
  await page.getByRole('button', { name: /PlayLand: Island/ }).first().click();
  await expect(page.getByRole('region', { name: 'Permanents' })).toContainText('Island', { timeout: 30_000 });
  await expect(page.getByText(/^Snapshot /)).not.toHaveText(before);
  for (let step = 0; step < 12; step++) {
    if ((await page.locator('body').innerText()).includes('Turn 2 ·')) break;
    const previous = await page.getByText(/^Snapshot /).innerText();
    const pass = page.getByRole('button', { name: 'PassPriority', exact: true });
    await expect(pass).toBeEnabled({ timeout: 30_000 });
    await pass.click();
    await expect(page.getByText(/^Snapshot /)).not.toHaveText(previous, { timeout: 30_000 });
  }
  await expect(page.getByText(/Turn 2 ·/)).toBeVisible({ timeout: 30_000 });
  for (let step = 0; step < 12; step++) {
    if (await page.getByRole('region', { name: 'Permanents' }).getByText('Island').count() >= 2) break;
    const previous = await page.getByText(/^Snapshot /).innerText();
    const pass = page.getByRole('button', { name: 'PassPriority', exact: true });
    await expect(pass).toBeEnabled({ timeout: 30_000 });
    await pass.click();
    await expect(page.getByText(/^Snapshot /)).not.toHaveText(previous, { timeout: 30_000 });
  }
  await expect(page.getByRole('region', { name: 'Permanents' }).getByText('Island')).toHaveCount(2, { timeout: 30_000 });
  await expect(page.getByRole('region', { name: 'Permanents' })).toContainText('Island · Player 2');
  expect(workers.some(url => url.includes('engine-worker'))).toBe(true);
  await page.getByRole('button', { name: 'Close session' }).click();
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
  await expect.poll(() => page.workers().some(worker => worker.url().includes('engine-worker'))).toBe(false);
  expect(errors).toEqual([]);
});


test('navigating away during a blocked database load retires the worker', async ({ page, context }) => {
  test.setTimeout(60_000);
  let release!: () => void;
  let requested!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const seen = new Promise<void>(resolve => { requested = resolve; });
  await context.route('**/card-data.json', async route => {
    requested();
    await gate;
    await route.fulfill({ json: fixture }).catch(() => undefined);
  });
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  await seen;
  await page.getByRole('link', { name: 'Foundation status' }).click();
  release();
  await expect.poll(() => page.workers().some(worker => worker.url().includes('engine-worker'))).toBe(false);
  await page.goto('/game');
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Battlefield' })).toHaveCount(0);
});
