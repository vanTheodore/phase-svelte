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
    (window as any).__priorityTrace = { snapshots: [], commands: [] };
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) { super(url, options); this.addEventListener('message', ({ data }) => {
        const snapshot = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
        const state = snapshot?.state?.state ?? snapshot?.state;
        if (state?.waiting_for) {
          const entries = (window as any).__priorityTrace.snapshots;
          entries.push({ turn: state.turn_number, phase: state.phase, waiting: state.waiting_for, actions: snapshot?.legalResult?.actions?.map((a: any) => a.type) });
          if (entries.length > 25) entries.shift();
        }
      }); }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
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
  await pass.click();
  await expect.poll(async () => Number(await page.locator('[data-game-page]').getAttribute('data-turn')), { timeout: 30_000 }).toBeGreaterThan(before);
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
