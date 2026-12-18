import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import path from 'node:path';

// Run only against a build made with SVELTE_ENGINE_WASM_URL=/test-external-engine.wasm.
// The test-only static host serves that URL from PHASE_TEST_EXTERNAL_WASM.
test('explicit external engine URL emits no bundled binary and boots the original Worker', async ({ page, context }) => {
  test.skip(!process.env.PHASE_TEST_EXTERNAL_WASM, 'Requires an external-asset test build');
  test.setTimeout(120_000);
  async function files(dir: string): Promise<string[]> {
    return (await Promise.all((await readdir(dir, { withFileTypes: true })).map(entry => {
      const name = path.join(dir, entry.name);
      return entry.isDirectory() ? files(name) : Promise.resolve([name]);
    }))).flat();
  }
  expect((await files('build')).filter(file => file.endsWith('.wasm'))).toEqual([]);
  const database: unknown = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));
  await context.route('**/card-data.json', route => route.fulfill({ json: database }));
  const wasmRequests: string[] = [];
  const workers: string[] = [];
  const errors: string[] = [];
  page.on('request', request => { if (new URL(request.url()).pathname.endsWith('.wasm')) wasmRequests.push(new URL(request.url()).pathname); });
  page.on('worker', worker => workers.push(worker.url()));
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('button', { name: 'Close session' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('region', { name: 'Your hand' })).toBeVisible();
  expect(wasmRequests).toEqual(['/test-external-engine.wasm']);
  expect(workers.some(url => url.includes('engine-worker'))).toBe(true);
  await page.getByRole('button', { name: 'Close session' }).click();
  await expect.poll(() => page.workers().some(worker => worker.url().includes('engine-worker'))).toBe(false);
  expect(errors).toEqual([]);
});
