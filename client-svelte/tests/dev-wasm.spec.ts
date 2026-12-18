import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const fixture = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));

for (const fallback of [false, true]) {
  test(`development serves the original WASM via ${fallback ? 'main thread' : 'Worker'}`, async ({ page, context }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    const wasm: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => { if (new URL(request.url()).pathname.endsWith('.wasm')) wasm.push(request.url()); });
    if (fallback) await page.addInitScript(() => Object.defineProperty(window, 'Worker', { value: undefined, configurable: true }));
    await context.route('**/card-data.json', route => route.fulfill({ json: fixture }));
    await page.goto('/game');
    await page.getByLabel('Opponent deck').fill('60 Island');
    await page.getByRole('button', { name: 'Start game' }).click();
    await expect(page.getByRole('button', { name: 'Close session' })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByRole('region', { name: 'Your hand' })).toBeVisible();
    expect(wasm).toHaveLength(1);
    expect(new URL(wasm[0]).pathname).toMatch(/\/engine_wasm_bg\.wasm$/);
    await page.getByRole('button', { name: 'Close session' }).click();
    await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
    expect(errors).toEqual([]);
  });
}
