import { expect, test } from '@playwright/test';

// Small upstream-style test database, NOT the generated production catalog.
// This only exercises the integration path; it is not First Contact certification.
import { createReadStream, readFileSync } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
const fixture: Record<string, unknown> = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));

test('opens and closes a local WASM game with a minimal test database', async ({ page, context }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const workers: string[] = [];
  const wasmRequests: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('worker', worker => workers.push(worker.url()));
  page.on('request', request => { if (new URL(request.url()).pathname.endsWith('.wasm')) wasmRequests.push(request.url()); });
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    const trace: unknown[] = [];
    (window as unknown as { __decisionTrace: unknown[] }).__decisionTrace = trace;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', ({ data }) => {
          const pair = data?.data?.snapshot ?? data?.data;
          const state = pair?.state?.state ?? pair?.state;
          if (pair?.legalResult && state?.waiting_for?.type === 'MulliganDecision') {
            trace.push({ actions: pair.legalResult.actions, waiting: state.waiting_for });
          }
        });
      }
      postMessage(message: unknown, transfer: Transferable[]): void;
      postMessage(message: unknown, options?: StructuredSerializeOptions): void;
      postMessage(message: unknown, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        const request = message as { type?: string; request?: { command?: unknown } };
        if (request.type === 'mutateLocal') trace.push({ command: request.request?.command });
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions);
        else super.postMessage(message, transferOrOptions);
      }
    };
  });
  await context.route('**/card-data.json', route => route.fulfill({ json: fixture }));
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('button', { name: 'Close session' })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole('region', { name: 'Your hand' })).toBeVisible();
  const decisions = await page.evaluate(() => (window as unknown as { __decisionTrace: Array<{ actions?: Array<{ type: string; data?: { choice?: { type: string } } }>; waiting?: { data: { pending: Array<{ player: number }> } } }> }).__decisionTrace);
  const initialMulligan = decisions.find(entry => entry.waiting);
  expect(initialMulligan?.waiting?.data.pending.map(entry => entry.player)).toEqual([0, 1]);
  expect(initialMulligan?.actions?.filter(action => action.type === 'MulliganDecision' && action.data?.choice?.type === 'Keep')).toHaveLength(2);
  await expect(page.getByRole('button', { name: 'Keep Hand', exact: true })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Mulligan', exact: true })).toHaveCount(1);
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click();
  const playable = page.locator('[data-hand-playable]').first();
  await expect(playable).toBeVisible({ timeout: 30_000 });
  const before = await page.locator('[data-game-page]').getAttribute('data-snapshot');
  const bounds = await playable.boundingBox();
  expect(bounds).not.toBeNull();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + 12);
  await page.mouse.down();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y - 100, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('region', { name: 'Permanents' }).getByRole('button', { name: 'Inspect Island' }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', before!);
  for (let step = 0; step < 12; step++) {
    if ((await page.locator('[data-game-page]').getAttribute('data-turn')) === '2') break;
    const previous = await page.locator('[data-game-page]').getAttribute('data-snapshot');
    const pass = page.locator('[data-action-type=PassPriority]');
    await expect(pass).toBeEnabled({ timeout: 30_000 });
    await pass.click();
    await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', previous!, { timeout: 30_000 });
  }
  await expect(page.locator('[data-game-page]')).toHaveAttribute('data-turn', '2', { timeout: 30_000 });
  for (let step = 0; step < 12; step++) {
    if (await page.getByRole('region', { name: 'Permanents' }).getByRole('button', { name: 'Inspect Island' }).count() >= 2) break;
    const previous = await page.locator('[data-game-page]').getAttribute('data-snapshot');
    const pass = page.locator('[data-action-type=PassPriority]');
    await expect(pass).toBeEnabled({ timeout: 30_000 });
    await pass.click();
    await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', previous!, { timeout: 30_000 });
  }
  await expect(page.getByRole('region', { name: 'Permanents' }).getByRole('button', { name: 'Inspect Island' })).toHaveCount(2, { timeout: 30_000 });
  await expect(page.getByRole('region', { name: 'Permanents' }).locator('[data-controller="1"]')).toHaveCount(1);
  expect(workers.some(url => url.includes('engine-worker'))).toBe(true);
  const submitted = await page.evaluate(() => (window as unknown as { __decisionTrace: Array<{ command?: { kind: string; actor?: number; action?: { type: string }; proposal?: { actor: number; action: { type: string } } } }> }).__decisionTrace);
  expect(submitted.some(entry => entry.command?.kind === 'action' && entry.command.actor === 0 && entry.command.action?.type === 'MulliganDecision')).toBe(true);
  expect(submitted.some(entry => entry.command?.kind === 'proposal' && entry.command.proposal?.actor === 1 && entry.command.proposal.action.type === 'MulliganDecision')).toBe(true);
  expect(wasmRequests).toHaveLength(1);
  expect(new URL(wasmRequests[0]).pathname).toMatch(/\/engine-[a-f0-9]{16}\.wasm$/);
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

test('main-thread fallback loads the same content-addressed engine asset', async ({ page, context }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  const wasmRequests: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (new URL(request.url()).pathname.endsWith('.wasm')) wasmRequests.push(request.url()); });
  await page.addInitScript(() => {
    // Exercise the upstream fallback path, not a fake engine.
    Object.defineProperty(window, 'Worker', { value: undefined, configurable: true });
  });
  await context.route('**/card-data.json', route => route.fulfill({ json: fixture }));
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('button', { name: 'Close session' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('region', { name: 'Your hand' })).toBeVisible();
  expect(wasmRequests).toHaveLength(1);
  expect(new URL(wasmRequests[0]).pathname).toMatch(/\/engine-[a-f0-9]{16}\.wasm$/);
  await page.getByRole('button', { name: 'Close session' }).click();
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('bundled build contains exactly one unchanged engine binary', async () => {
  async function files(directory: string): Promise<string[]> {
    const entries = await readdir(directory, { withFileTypes: true });
    return (await Promise.all(entries.map(entry => {
      const name = path.join(directory, entry.name);
      return entry.isDirectory() ? files(name) : Promise.resolve([name]);
    }))).flat();
  }
  async function sha256(file: string): Promise<string> {
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    return hash.digest('hex');
  }
  const wasmFiles = (await files('build')).filter(file => file.endsWith('.wasm'));
  expect(wasmFiles).toHaveLength(1);
  const source = '../client/src/wasm/engine_wasm_bg.wasm';
  expect((await stat(wasmFiles[0])).size).toBe((await stat(source)).size);
  const sourceDigest = await sha256(source);
  expect(await sha256(wasmFiles[0])).toBe(sourceDigest);
  expect(path.basename(wasmFiles[0])).toBe(`engine-${sourceDigest.slice(0, 16)}.wasm`);
});

test('closing with an AI proposal in flight retires its Worker and permits a new game', async ({ page, context }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    const flags = window as unknown as { __aiBlocked: boolean };
    flags.__aiBlocked = false;
    window.Worker = class extends NativeWorker {
      postMessage(message: unknown, transfer: Transferable[]): void;
      postMessage(message: unknown, options?: StructuredSerializeOptions): void;
      postMessage(message: unknown, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        const type = (message as { type?: string })?.type;
        if (!flags.__aiBlocked && type?.startsWith('getAiActionProposal')) {
          flags.__aiBlocked = true;
          return; // Leave this one RPC pending while the UI closes the game.
        }
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions);
        else super.postMessage(message, transferOrOptions);
      }
    };
  });
  await context.route('**/card-data.json', route => route.fulfill({ json: fixture }));
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('button', { name: 'Close session' })).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __aiBlocked: boolean }).__aiBlocked), { timeout: 30_000 }).toBe(true);
  await page.getByRole('button', { name: 'Close session' }).click();
  await expect.poll(() => page.workers().some(worker => worker.url().includes('engine-worker'))).toBe(false);
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('button', { name: 'Close session' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('region', { name: 'Your hand' })).toBeVisible();
  await page.getByRole('button', { name: 'Close session' }).click();
  await expect.poll(() => page.workers().some(worker => worker.url().includes('engine-worker'))).toBe(false);
  expect(errors).toEqual([]);
});

test('navigating away with a human mutation in flight retires the Worker', async ({ page, context }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    const flags = window as unknown as { __blockMutation: boolean; __mutationBlocked: boolean };
    flags.__blockMutation = false;
    flags.__mutationBlocked = false;
    window.Worker = class extends NativeWorker {
      postMessage(message: unknown, transfer: Transferable[]): void;
      postMessage(message: unknown, options?: StructuredSerializeOptions): void;
      postMessage(message: unknown, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        const request = message as { type?: string; request?: { command?: { kind?: string; actor?: number } } };
        if (flags.__blockMutation && request.type === 'mutateLocal' && request.request?.command?.kind === 'action' && request.request.command.actor === 0) {
          flags.__mutationBlocked = true;
          return;
        }
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions);
        else super.postMessage(message, transferOrOptions);
      }
    };
  });
  await context.route('**/card-data.json', route => route.fulfill({ json: fixture }));
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 60_000 });
  const playable = page.locator('[data-hand-playable]').first();
  await expect(playable).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => { (window as unknown as { __blockMutation: boolean }).__blockMutation = true; });
  const bounds = await playable.boundingBox();
  expect(bounds).not.toBeNull();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + 12);
  await page.mouse.down();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y - 100, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __mutationBlocked: boolean }).__mutationBlocked)).toBe(true);
  await page.goto('/foundation');
  await expect.poll(() => page.workers().some(worker => worker.url().includes('engine-worker'))).toBe(false);
  await page.goto('/game');
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Battlefield' })).toHaveCount(0);
  expect(errors).toEqual([]);
});
