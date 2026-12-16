import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
function fixture(key: string) {
  const card = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(s => JSON.parse(s)).find(r => r.key === key)?.card;
  if (!card || card.legalities?.standard !== 'legal') throw Error(`Missing Standard fixture: ${key}`);
  return card;
}
const base = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));
const cards = { island: base.island, forest: fixture('forest'), 'llanowar elves': fixture('llanowar elves'), opt: fixture('opt') };

test('genuine Opt resolves scry and draw', async ({ page, context }) => {
  test.setTimeout(360_000);
  const bottom = process.env.PHASE_OPT_BOTTOM !== '0';
  await page.addInitScript(() => {
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', priorityPassingMode: 'FullControl', phaseStops: [], animationSpeedMultiplier: 0, masterVolume: 0, sfxVolume: 0, musicVolume: 0 } }));
    (window as any).__opt = { seeds: [], snapshots: [], commands: [] };
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) { super(url, options); this.addEventListener('message', ({ data }) => {
        if (data?.type === 'optSeed') (window as any).__opt.seeds.push(data.seed);
        const snapshot = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
        const state = snapshot?.state?.state ?? snapshot?.state;
        if (state?.waiting_for) (window as any).__opt.snapshots.push({ state, legalResult: snapshot.legalResult });
      }); }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.type === 'mutateLocal') (window as any).__opt.commands.push(message.request?.command);
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  });
  await context.route('**/engine-worker-*.js', async route => { const response = await route.fetch(); await route.fulfill({ response, body: `self.addEventListener('message', e => { if (e.data?.type === 'initializeGame') self.postMessage({ type: 'optSeed', seed: e.data.seed }); });\n${await response.text()}` }); });
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/game');
  await page.getByLabel('Your deck').fill('56 Island\n4 Opt');
  await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves');
  await page.getByLabel('Game seed').fill(process.env.PHASE_OPT_SEED ?? '117');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 60_000 });
  // The opponent may still be bottoming cards in the simultaneous mulligan.
  // Wait for that engine phase and its transient rail to settle before treating
  // a pending decision as an unported player-facing interaction.
  await expect.poll(() => page.evaluate(() => (window as any).__opt.snapshots.at(-1)?.state.waiting_for.type), { timeout: 60_000 }).not.toBe('MulliganDecision');
  await expect(page.locator('[data-pending-decision]')).toHaveCount(0, { timeout: 60_000 });
  console.log('OPENING', await page.evaluate(() => { const s=(window as any).__opt.snapshots.at(-1)?.state; return s?.players[0].hand.map((id: number) => s.objects[id]?.name); }));
  expect(await page.evaluate(() => (window as any).__opt.seeds)).toEqual([Number(process.env.PHASE_OPT_SEED ?? '117')]);
  let cast = false, didScry = false;
  for (let i = 0; i < 140; i++) {
    const scry = page.getByRole('dialog', { name: 'Scry', exact: true });
    const attack = page.getByRole('dialog', { name: 'Declare attackers' });
    const block = page.getByRole('dialog', { name: 'Declare blockers' });
    const discard = page.getByRole('dialog', { name: 'Discard' });
    const pass = page.locator('[data-action-type=PassPriority]');
    const hand = page.getByRole('region', { name: 'Your hand' });
    await expect.poll(async () => await scry.isVisible() || await attack.isVisible() || await block.isVisible() || await discard.isVisible() || await page.locator('[data-pending-decision]').isVisible() || await hand.locator('[data-hand-playable]').first().isVisible() || (await pass.isVisible() && await pass.isEnabled()), { timeout: 45_000 }).toBe(true);
    const previous = await page.locator('[data-game-page]').getAttribute('data-snapshot');
    if (await scry.isVisible()) {
      expect(await scry.locator('[data-scry-toggle]').count()).toBe(1);
      if (bottom) await scry.locator('[data-scry-toggle]').click();
      await scry.locator('[data-scry-confirm]').click(); didScry = true;
    } else if (await attack.isVisible()) await attack.locator('[data-confirm-attack]').click();
    else if (await block.isVisible()) await block.locator('[data-confirm-block]').click();
    else if (await discard.isVisible()) { for (const c of await discard.locator('[data-discard-card]').all()) { if (await discard.locator('[data-confirm-discard]').isEnabled()) break; await c.click(); } await discard.locator('[data-confirm-discard]').click(); }
    else if (await page.locator('[data-pending-decision]').isVisible()) throw Error(`Unported ${JSON.stringify(await page.evaluate(() => (window as any).__opt.snapshots.at(-1)))}`);
    else {
      const playable = hand.locator('[data-hand-playable]');
      const opt = playable.filter({ has: page.getByRole('img', { name: 'Opt', exact: true }) }).first();
      const land = playable.filter({ has: page.getByRole('img', { name: 'Island', exact: true }) }).first();
      if (!cast && await opt.isVisible()) { await opt.click(); await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=CastSpell]').click(); cast = true; }
      else if (await land.isVisible()) { await land.click(); await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=PlayLand]').click(); }
      else { await expect(pass).toBeEnabled({ timeout: 30_000 }); await pass.click(); }
    }
    await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', previous!, { timeout: 45_000 });
    const current = await page.evaluate(() => (window as any).__opt.snapshots.at(-1)?.state);
    console.log(`step ${i} turn=${current?.turn_number} waiting=${current?.waiting_for?.type} stack=${current?.stack?.map((e: any) => current.objects[e.source_id]?.name)}`);
    if (didScry && current.players[0].graveyard.some((id: number) => current.objects[id]?.name === 'Opt')) break;
  }
  expect(cast).toBe(true); expect(didScry).toBe(true);
  const trace = await page.evaluate(() => (window as any).__opt);
  const prompt = trace.snapshots.find((s: any) => s.state.waiting_for.type === 'ScryChoice');
  const after = trace.snapshots.findLast((s: any) => s.state.players[0].graveyard.some((id: number) => s.state.objects[id]?.name === 'Opt'));
  expect(prompt).toBeTruthy(); expect(after).toBeTruthy();
  expect(trace.snapshots.some((s: any) => s.state.stack.some((entry: any) => s.state.objects[entry.source_id]?.name === 'Opt'))).toBe(true);
  expect(after.state.players[0].hand.length).toBe(prompt.state.players[0].hand.length + 1);
  const offer = prompt.legalResult.viewerInteraction.opportunities.find((o: any) => o.response?.type === 'schema' && o.response.data.spec.type === 'select');
  const choice = trace.commands.find((c: any) => c?.kind === 'interaction' && c.submission?.interactionId === offer.interactionId && c.submission.response?.type === 'select');
  expect(choice?.submission.response.data.choiceIds).toHaveLength(bottom ? 0 : 1);
  const revealed = prompt.state.waiting_for.data.cards[0];
  if (!bottom) expect(after.state.players[0].hand).toContain(revealed);
  else expect(after.state.players[0].hand).not.toContain(revealed);
  console.log(`scry card ${revealed}, bottom=${bottom}, hand ${prompt.state.players[0].hand.length} -> ${after.state.players[0].hand.length}`);
});
