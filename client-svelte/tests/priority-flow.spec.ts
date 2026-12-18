import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { freemem, totalmem } from 'node:os';
const cards = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));

test('priority mode, phase stops and pass turn use the original game session', async ({ page, context }) => {
  test.setTimeout(90_000);
  const diagnostic = process.env.PHASE_PRIORITY_DIAGNOSTICS === '1';
  const samples: unknown[] = [];
  let crashed = false;
  let browserDisconnected = false;
  page.on('crash', () => { crashed = true; });
  page.context().browser()?.on('disconnected', () => { browserDisconnected = true; });
  if (diagnostic) await page.addInitScript(() => {
    const trace: any = (window as any).__priorityTrace = { snapshots: [], commands: [], events: [] };
    const record = (stage: string, details: unknown) => { trace.events.push({ t: performance.now(), stage, details }); if (trace.events.length > 2000) trace.events.shift(); };
    (window as any).__phasePriorityTrace = record;
    document.addEventListener('click', event => { const el = (event.target as Element)?.closest('[data-pass-turn]'); if (el) record('dom.click', { turn: document.querySelector('[data-game-page]')?.getAttribute('data-turn'), disabled: (el as HTMLButtonElement).disabled }); }, true);
    new MutationObserver(() => { const board = document.querySelector('[data-game-page]'); if (!board) return; const pass = document.querySelector('[data-pass-turn]') as HTMLButtonElement | null; const value = JSON.stringify([board.getAttribute('data-turn'), board.getAttribute('data-snapshot'), pass?.disabled, !!document.querySelector('[data-stop-passing]')]); if ((window as any).__lastPriorityDom !== value) { (window as any).__lastPriorityDom = value; record('dom.update', JSON.parse(value)); } }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-turn', 'data-snapshot', 'disabled'] });
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) { super(url, options); this.addEventListener('message', ({ data }) => {
        const snapshot = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
        const state = snapshot?.state?.state ?? snapshot?.state;
        if (data?.type) record('worker.receive', { type: data.type, id: data.id, requestId: data.requestId, mutationKind: data?.data?.kind, outcomeStatus: data?.data?.outcome?.status, seq: snapshot?.seq, turn: state?.turn_number, phase: state?.phase, waiting: state?.waiting_for });
        if (state?.waiting_for) {
          const entries = (window as any).__priorityTrace.snapshots;
          entries.push({ turn: state.turn_number, phase: state.phase, waiting: state.waiting_for, actions: snapshot?.legalResult?.actions?.map((a: any) => a.type) });
          if (entries.length > 25) entries.shift();
        }
      }); }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.type) record('worker.send', { type: message.type, id: message.id, requestId: message.requestId, command: message.request?.command });
        if (message?.type === 'mutateLocal') { const commands = (window as any).__priorityTrace.commands; commands.push(message.request?.command); if (commands.length > 25) commands.shift(); }
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  });
  const sample = () => {
    try {
      const rows = execFileSync('ps', ['-eo', 'rss=,args='], { encoding: 'utf8' }).split('\n').filter(row => /\/tmp\/chromium(?:\s|$)/.test(row));
      samples.push({ time: Date.now(), freeBytes: freemem(), totalBytes: totalmem(), browserProcesses: rows.length, browserRssKiB: rows.reduce((sum, row) => sum + Number(row.trim().split(/\s+/)[0]), 0), nodeRssBytes: process.memoryUsage().rss });
    } catch { samples.push({ time: Date.now(), freeBytes: freemem() }); }
  };
  if (diagnostic) sample();
  const timer = diagnostic ? setInterval(sample, 1000) : null;
  try {
  await page.addInitScript(() => localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', priorityPassingMode: 'FullControl', phaseStops: [], animationSpeedMultiplier: 0 } })));
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand' }).click({ timeout: 60_000 });
  const mode = page.getByLabel('Priority control');
  await expect(mode).toHaveValue('FullControl');
  await mode.selectOption('Standard');
  await expect(mode).toHaveValue('Standard');
  await page.getByText('Turn phases', { exact: true }).click();
  const upkeep = page.getByRole('button', { name: /Upkeep/ });
  await upkeep.click();
  await expect(upkeep).toContainText('All turns');
  await upkeep.click();
  await expect(upkeep).toContainText('My turns');
  await upkeep.click();
  await expect(upkeep).toContainText("Opponents' turns");
  await upkeep.click();
  await expect(upkeep).toHaveAttribute('aria-pressed', 'false');
  await page.getByText('Turn phases', { exact: true }).click();
  const before = Number(await page.locator('[data-game-page]').getAttribute('data-turn'));
  const pass = page.locator('[data-pass-turn]');
  await expect(pass).toBeVisible({ timeout: 30_000 });
  if (diagnostic) await page.evaluate((n) => (window as any).__phasePriorityTrace('test.expected', { before: n, condition: 'data-turn greater than before' }), before);
  await pass.click();
  await expect.poll(async () => Number(await page.locator('[data-game-page]').getAttribute('data-turn')), { timeout: 30_000 }).toBeGreaterThan(before);
  if (diagnostic) {
    await page.evaluate(() => (window as any).__phasePriorityTrace('test.satisfied', { turn: document.querySelector('[data-game-page]')?.getAttribute('data-turn') }));
    // No Worker stub: correlate the actual RPC and its response by request ID.
    expect(page.workers().some(worker => worker.url().includes('engine-worker'))).toBe(true);
    const evidence = await page.evaluate(() => {
      const events = (window as any).__priorityTrace.events as Array<{ stage: string; details: any }>;
      const click = events.findIndex(event => event.stage === 'dom.click');
      const sends = events.slice(click + 1).filter(event => event.stage === 'worker.send'
        && event.details.type === 'mutateLocal' && event.details.command?.action?.type === 'SetAutoPass');
      const answers = sends.map(send => events.find(event => event.stage === 'worker.receive' && event.details.id === send.details.id));
      return { click, sends: sends.map(event => event.details), answers: answers.map(event => event?.details) };
    });
    expect(evidence.click).toBeGreaterThanOrEqual(0);
    expect(evidence.sends).toHaveLength(1);
    expect(evidence.sends[0].command).toMatchObject({ kind: 'action', actor: 0, action: { type: 'SetAutoPass' } });
    expect(evidence.answers).toEqual([expect.objectContaining({ type: 'result', mutationKind: 'completed', outcomeStatus: 'applied' })]);
  }
  } finally {
    if (timer) clearInterval(timer);
    if (diagnostic) {
      sample();
      let trace: unknown = null;
      try { trace = await page.evaluate(() => ({ trace: (window as any).__priorityTrace, heap: (performance as any).memory ? { used: (performance as any).memory.usedJSHeapSize, total: (performance as any).memory.totalJSHeapSize } : null, visibility: document.visibilityState })); } catch { /* A crashed page cannot be inspected. */ }
      console.log(`PRIORITY_DIAGNOSTICS ${JSON.stringify({ crashed, browserDisconnected, closed: page.isClosed(), pages: context.pages().length, workers: page.workers().map(w => w.url().split('/').pop()), samples, trace })}`);
    }
  }
});
