import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
function fixture(key: string) {
  const rows = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
  const card = rows.find(row => row.key === key)?.card;
  if (!card || card.legalities?.standard !== 'legal') throw Error(`Missing Standard fixture: ${key}`);
  return card;
}
const names = ['island', 'forest', 'spectral sailor', 'giant growth', 'unsummon', 'llanowar elves'];
const cards = Object.fromEntries(names.map(key => [key, fixture(key)]));

test('Spectral Sailor activation pays mana and draws a card', async ({ page, context }) => {
  test.setTimeout(600_000);
  await page.addInitScript(() => {
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', priorityPassingMode: 'FullControl', phaseStops: [], animationSpeedMultiplier: 0, masterVolume: 0, sfxVolume: 0, musicVolume: 0 } }));
    (window as any).__chain = { seeds: [], snapshots: [], commands: [], outcomes: [] };
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) { super(url, options); this.addEventListener('message', ({ data }) => {
        const trace = (window as any).__chain;
        if (data?.type === 'chainSeed') trace.seeds.push(data.seed);
        const snapshot = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
        const state = snapshot?.state?.state ?? snapshot?.state;
        if (state?.waiting_for) trace.snapshots.push({ state, legalResult: snapshot.legalResult });
        if (data?.data?.outcome) trace.outcomes.push(data.data.outcome);
      }); }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.type === 'mutateLocal') (window as any).__chain.commands.push(message.request?.command);
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  });
  await context.route('**/engine-worker-*.js', async route => { const response = await route.fetch(); await route.fulfill({ response, body: `self.addEventListener('message', e => { if (e.data?.type === 'initializeGame') self.postMessage({ type: 'chainSeed', seed: e.data.seed }); });\n${await response.text()}` }); });
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/game');
  await page.getByLabel('Your deck').fill('24 Island\n24 Forest\n4 Spectral Sailor\n4 Giant Growth\n4 Unsummon');
  await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves');
  await page.getByLabel('Game seed').fill('23');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 60_000 });
  expect(await page.evaluate(() => (window as any).__chain.seeds)).toEqual([23]);
  await expect.poll(() => page.evaluate(() => (window as any).__chain.snapshots.at(-1)?.state.waiting_for.type), { timeout: 60_000 }).not.toBe('MulliganDecision');
  let sailorId: number | null = null, activated = false, handBefore = 0;
  for (let i = 0; i < 180; i++) {
    const target = page.getByRole('dialog', { name: 'Choose targets' });
    const attack = page.getByRole('dialog', { name: 'Declare attackers' });
    const block = page.getByRole('dialog', { name: 'Declare blockers' });
    const discard = page.getByRole('dialog', { name: 'Discard' });
    const hand = page.getByRole('region', { name: 'Your hand' });
    const pass = page.locator('[data-action-type=PassPriority]');
    await expect.poll(async () => await target.isVisible() || await attack.isVisible() || await block.isVisible() || await discard.isVisible() || await page.locator('[data-pending-decision]').isVisible() || await hand.locator('[data-hand-playable]').first().isVisible() || (await pass.isVisible() && await pass.isEnabled()) || await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible(), { timeout: 40_000 }).toBe(true);
    const previous = await page.locator('[data-game-page]').getAttribute('data-snapshot');
    const state = await page.evaluate(() => (window as any).__chain.snapshots.at(-1).state);
    if (await target.isVisible()) {
      const choice = target.locator('[data-target-choice]').filter({ hasText: `Spectral Sailor #${sailorId}` });
      await expect(choice).toBeVisible(); await choice.click(); await target.locator('[data-confirm-target]').click();
    } else if (await attack.isVisible()) await attack.locator('[data-confirm-attack]').click();
    else if (await block.isVisible()) await block.locator('[data-confirm-block]').click();
    else if (await discard.isVisible()) { for (const c of await discard.locator('[data-discard-card]').all()) { if (await discard.locator('[data-confirm-discard]').isEnabled()) break; await c.click(); } await discard.locator('[data-confirm-discard]').click(); }
    else if (await page.locator('[data-pending-decision]').isVisible()) throw Error(`Unported ${JSON.stringify(state.waiting_for)}`);
    else if (await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible()) break;
    else {
      const playable = hand.locator('[data-hand-playable]');
      const byName = (name: string) => playable.filter({ has: page.getByRole('img', { name, exact: true }) }).first();
      const sailor = byName('Spectral Sailor'), growth = byName('Giant Growth'), unsummon = byName('Unsummon'), island = byName('Island'), forest = byName('Forest');
      const onField = state.battlefield.filter((id: number) => state.objects[id]?.controller === 0 && state.objects[id]?.name === 'Spectral Sailor');
      if (onField.length && sailorId === null) sailorId = onField[0];
      const untapped = (name: string) => state.battlefield.some((id: number) => state.objects[id]?.controller === 0 && state.objects[id]?.name === name && !state.objects[id]?.tapped);
      const stack = state.stack.map((entry: any) => state.objects[entry.source_id]?.name);
      const ability = sailorId === null ? null : state && (await page.evaluate(() => (window as any).__chain.snapshots.at(-1).legalResult)).actions.find((action: any) => action.type === 'ActivateAbility' && action.data.source_id === sailorId);
      if (!activated && ability) {
        handBefore = state.players[0].hand.length;
        await page.locator(`[data-object-id="${sailorId}"][data-controller="0"]`).click();
        const inspection = page.getByRole('dialog', { name: 'Card inspection' });
        await expect(inspection.locator('[data-action-type=ActivateAbility]')).toContainText('Draw a card');
        await expect(inspection.locator('[data-action-type=ActivateAbility]')).toContainText('Spectral Sailor');
        await inspection.locator('[data-action-type=ActivateAbility]').click();
        activated = true;
      } else if (!sailorId && await sailor.isVisible()) {
        await sailor.click(); await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=CastSpell]').click();
      } else if (!activated && (await island.isVisible() || await forest.isVisible())) {
        const land = await island.isVisible() ? island : forest;
        await land.click(); await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=PlayLand]').click();
      } else { await expect(pass).toBeEnabled({ timeout: 30_000 }); await pass.click(); }
    }
    await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', previous!, { timeout: 40_000 });
    const current = await page.evaluate(() => (window as any).__chain.snapshots.at(-1).state);
    if (activated && current.players[0].hand.length > handBefore) break;
  }
  expect(activated).toBe(true); expect(sailorId).not.toBeNull();
  const trace = await page.evaluate(() => (window as any).__chain);
  const events = trace.outcomes.flatMap((outcome: any) => outcome.result?.events ?? []);
  const stack = trace.snapshots.find((snapshot: any) => snapshot.state.stack.some((entry: any) => entry.kind.type === 'ActivatedAbility' && entry.source_id === sailorId));
  expect(stack).toBeTruthy();
  const entry = stack.state.stack.find((item: any) => item.kind.type === 'ActivatedAbility' && item.source_id === sailorId);
  const payment = entry.kind.data.ability.noted_mana_payment;
  expect(payment.types).toHaveLength(4);
  expect(payment.types).toContain('Blue');
  const sources = payment.mana_spent_source_snapshots.map((source: any) => source.source_id);
  expect(new Set(sources).size).toBe(4);
  expect(sources.every((id: number) => stack.state.objects[id]?.tapped)).toBe(true);
  expect(events).toEqual(expect.arrayContaining([
    expect.objectContaining({ type: 'AbilityActivated', data: expect.objectContaining({ source_id: sailorId, stack_entry: entry.id, kind: 'Normal', activation_cost: { Cost: { type: 'Mana', cost: { type: 'Cost', generic: 3, shards: ['Blue'] } } } }) }),
    expect.objectContaining({ type: 'EffectResolved', data: { kind: 'Draw', source_id: sailorId } }),
    expect.objectContaining({ type: 'StackResolved', data: { object_id: entry.id, outcome: 'Resolved' } }),
  ]));
  const drawn = events.findLast((event: any) => event.type === 'CardDrawn' && event.data.player_id === 0);
  expect(drawn).toBeTruthy();
  const after = trace.snapshots.at(-1).state;
  expect(after.players[0].hand.length).toBe(handBefore + 1);
  expect(after.players[0].hand).toContain(drawn.data.object_id);
  expect(after.battlefield).toContain(sailorId);
});
