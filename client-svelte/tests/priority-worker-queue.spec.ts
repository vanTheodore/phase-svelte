import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const cards = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));
const dispatchUrl = `/@fs${resolve('../client/src/game/dispatch.ts')}`;
const storeUrl = `/@fs${resolve('../client/src/stores/gameStoreCore.ts')}`;

test('a queued old Pass turn is dropped after a real Worker changes priority', async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: {
      language: 'en', priorityPassingMode: 'FullControl', phaseStops: [], animationSpeedMultiplier: 0,
    } }));
    // Hold one *real* Worker response after the engine has run, not the
    // command or its result. Redispatch the exact received data on release.
    const gate: any = (window as any).__priorityWorkerGate = { armed: false, held: false, sent: [] };
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', event => {
          if (gate.id !== undefined && event.data?.id === gate.id && !gate.held) {
            gate.held = true;
            gate.response = event.data;
            event.stopImmediatePropagation();
            gate.release = () => this.dispatchEvent(new MessageEvent('message', { data: gate.response }));
          }
        });
      }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.type === 'mutateLocal') {
          gate.sent.push(message.request?.command);
          if (gate.armed) { gate.armed = false; gate.id = message.id; }
        }
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions);
        else super.postMessage(message, transferOrOptions);
      }
    };
  });
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand' }).click({ timeout: 60_000 });
  await expect(page.locator('[data-pass-turn]')).toBeEnabled({ timeout: 60_000 });
  await expect.poll(async () => page.evaluate(async ({ dispatchUrl, storeUrl }) => {
    const dispatch = await import(/* @vite-ignore */ dispatchUrl);
    const store = await import(/* @vite-ignore */ storeUrl);
    const state = store.useGameStore.getState();
    return dispatch.isDispatchIdle() && state.waitingFor?.type === 'Priority' && state.waitingFor.data.player === 0;
  }, { dispatchUrl, storeUrl }), { timeout: 30_000 }).toBe(true);
  expect(page.workers().some(worker => worker.url().includes('engine-worker'))).toBe(true);
  await page.evaluate(async ({ dispatchUrl }) => {
    const dispatch = await import(/* @vite-ignore */ dispatchUrl);
    const gate = (window as any).__priorityWorkerGate;
    gate.sent = [];
    gate.armed = true;
    gate.first = dispatch.dispatchActionWithOutcome({ type: 'PassPriority' }, 0);
  }, { dispatchUrl });
  await page.waitForFunction(() => (window as any).__priorityWorkerGate.held, undefined, { timeout: 30_000 });
  const evidence = await page.evaluate(async ({ dispatchUrl, storeUrl }) => {
    const dispatch = await import(/* @vite-ignore */ dispatchUrl);
    const store = await import(/* @vite-ignore */ storeUrl);
    const gate = (window as any).__priorityWorkerGate;
    const before = store.useGameStore.getState().gameState;
    const old = dispatch.dispatchActionWithOutcome({ type: 'SetAutoPass', data: { mode: {
      type: 'UntilTurnBoundary', until: 'EndOfCurrentTurn',
    } } }, 0);
    gate.release();
    const [first, stale] = await Promise.all([gate.first, old]);
    return { first, stale, sent: gate.sent, before: before?.waiting_for,
      after: store.useGameStore.getState().gameState?.waiting_for,
      workerResult: gate.response?.data?.outcome?.status,
      workerAfter: (gate.response?.data?.pair?.snapshot?.state?.state ?? gate.response?.data?.pair?.snapshot?.state)?.waiting_for };
  }, { dispatchUrl, storeUrl });
  expect(evidence.before).toEqual({ type: 'Priority', data: { player: 0 } });
  expect(evidence.workerResult).toBe('applied');
  expect(evidence.workerAfter).toEqual({ type: 'Priority', data: { player: 1 } });
  expect(evidence.sent[0]).toMatchObject({ kind: 'interaction', actor: 0 });
  expect(evidence.first).toEqual({ status: 'applied' });
  expect(evidence.stale).toEqual({ status: 'superseded', cause: 'queue-dropped' });
  expect(evidence.after).not.toEqual(evidence.before);
  expect(evidence.sent.filter((command: any) => command?.action?.type === 'SetAutoPass')).toHaveLength(0);
});
