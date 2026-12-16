import { expect, test, type Browser, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
function fixture(key: string) {
  const card = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(s => JSON.parse(s)).find(r => r.key === key)?.card;
  if (!card || card.legalities?.standard !== 'legal') throw Error(`Missing Standard fixture: ${key}`);
  return card;
}
const base = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));
const cards = { island: base.island, forest: fixture('forest'), 'llanowar elves': fixture('llanowar elves'), opt: fixture('opt') };
type Snapshot = { state: any; legalResult: any };
function normalize(snapshot: Snapshot) {
  const state = snapshot.state.state ?? snapshot.state;
  return { turn: state.turn_number, phase: state.phase, active: state.active_player, waiting: state.waiting_for,
    players: state.players.map((p: any) => ({ id: p.id, life: p.life, hand: p.hand.map((id: number) => ({ id, name: state.objects[id]?.name })), libraryCount: p.library.length, graveyard: p.graveyard.map((id: number) => ({ id, name: state.objects[id]?.name })) })),
    battlefield: state.battlefield.map((id: number) => ({ id, name: state.objects[id]?.name, tapped: state.objects[id]?.tapped })),
    stack: state.stack.map((item: any) => ({ source: item.source_id, name: state.objects[item.source_id]?.name })),
    actions: snapshot.legalResult.actions.map((action: any) => action.type).sort() };
}
async function dragCard(page: Page, objectId: number) {
  const card = page.locator(`[data-hand-card][data-object-id="${objectId}"]`);
  await expect(card).toBeVisible({ timeout: 30_000 });
  const point = await page.evaluate(id => {
    const node = document.querySelector(`[data-hand-card][data-object-id="${id}"]`)!;
    const rect = node.getBoundingClientRect();
    for (let fy = .05; fy < .9; fy += .05) for (let fx = .1; fx < .9; fx += .05) {
      const x = rect.left + rect.width * fx, y = rect.top + rect.height * fy;
      if (x > 0 && y > 0 && x < innerWidth && y < innerHeight && document.elementFromPoint(x, y)?.closest('[data-hand-card]') === node) return { x, y };
    }
    return null;
  }, objectId);
  expect(point).not.toBeNull();
  await page.mouse.move(point!.x, point!.y); await page.mouse.down();
  await page.mouse.move(point!.x, Math.max(0, point!.y - 330), { steps: 12 }); await page.mouse.up();
}
async function play(browser: Browser, react: boolean) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await page.addInitScript(({ react }) => {
    const deck = (main_deck: string[]) => ({ main_deck, sideboard: [], commander: [], planar_deck: [], scheme_deck: [], attraction_deck: [], contraption_deck: [], sticker_sheets: [], signature_spell: [], companion: [], printings: [] });
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', nativeEngineEnabled: false, animationSpeedMultiplier: 0, masterVolume: 0, sfxVolume: 0, musicVolume: 0, logPanelLastChoice: 'closed', priorityPassingMode: 'FullControl', phaseStops: [], cardPreviewMode: 'side', boardBackground: 'none' } }));
    if (react) sessionStorage.setItem('phase:draft-deck:opt-differential', JSON.stringify({ player: deck([...Array(56).fill('Island'), ...Array(4).fill('Opt')]), opponent: deck([...Array(56).fill('Forest'), ...Array(4).fill('Llanowar Elves')]), ai_decks: [], ai_difficulties: ['Medium'] }));
    (window as any).__optDiff = { seeds: [], snapshots: [], commands: [], outcomes: [] };
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) { super(url, options); this.addEventListener('message', ({ data }) => {
        const trace = (window as any).__optDiff;
        if (data?.type === 'observedOptSeed') trace.seeds.push(data.seed);
        const snapshot = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
        if (snapshot?.state && snapshot?.legalResult) trace.snapshots.push(snapshot);
        if (data?.data?.outcome) trace.outcomes.push(data.data.outcome);
      }); }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (react && message?.type === 'initializeGame') message = { ...message, seed: 117 };
        if (message?.type === 'mutateLocal') (window as any).__optDiff.commands.push(message.request?.command);
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  }, { react });
  await context.route('**/engine-worker-*.js', async route => { const response = await route.fetch(); await route.fulfill({ response, body: `self.addEventListener('message', e => { if (e.data?.type === 'initializeGame') self.postMessage({ type: 'observedOptSeed', seed: e.data.seed }); });\n${await response.text()}` }); });
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await context.route('**/scryfall-data.json', route => route.fulfill({ json: {} }));
  await context.route('**/scryfall-sets.json', route => route.fulfill({ json: {} }));
  if (react) await page.goto('http://127.0.0.1:4181/game/opt-differential?mode=ai&difficulty=Medium&players=2&first=play');
  else { await page.goto('http://127.0.0.1:4180/game'); await page.getByLabel('Your deck').fill('56 Island\n4 Opt'); await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves'); await page.getByLabel('Game seed').fill('117'); await page.getByRole('button', { name: 'Start game' }).click(); }
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => (window as any).__optDiff.seeds), { timeout: 30_000 }).toEqual([117]);
  let land = false, cast = false;
  const scryDialog = page.getByRole('dialog', { name: 'Scry', exact: true });
  for (let i = 0; i < 20; i++) {
    const pass = react ? page.locator('button.corner-action-primary') : page.locator('[data-action-type=PassPriority]');
    await expect.poll(async () => await scryDialog.isVisible() || (await pass.isVisible() && await pass.isEnabled()) || (!react && await page.locator('[data-hand-playable]').first().isVisible()), { timeout: 40_000 }).toBe(true);
    if (await scryDialog.isVisible()) break;
    const prior = await page.evaluate(() => (window as any).__optDiff.snapshots.length);
    const snap = await page.evaluate(() => (window as any).__optDiff.snapshots.at(-1));
    const state = snap.state.state ?? snap.state;
    const actions = snap.legalResult.actions;
    const play = actions.find((a: any) => a.type === 'PlayLand' && state.objects[a.data.object_id]?.name === 'Island');
    const spell = actions.find((a: any) => a.type === 'CastSpell' && state.objects[a.data.object_id]?.name === 'Opt');
    const uiLand = !react && await page.getByRole('region', { name: 'Your hand' }).locator('[data-hand-playable]').filter({ has: page.getByRole('img', { name: 'Island', exact: true }) }).first().isVisible();
    const uiSpell = !react && await page.getByRole('region', { name: 'Your hand' }).locator('[data-hand-playable]').filter({ has: page.getByRole('img', { name: 'Opt', exact: true }) }).first().isVisible();
    console.log(`${react ? 'React' : 'Svelte'} step ${i} turn=${state.turn_number} phase=${state.phase} play=${!!play} spell=${!!spell} ui=${uiLand}/${uiSpell}`);
    if (!land && play && (react ? await page.getByRole('button', { name: 'Begin Combat', exact: true }).isVisible() : uiLand)) {
      if (react) await dragCard(page, play.data.object_id);
      else { await page.getByRole('region', { name: 'Your hand' }).locator('[data-hand-playable]').filter({ has: page.getByRole('img', { name: 'Island', exact: true }) }).first().click({ timeout: 10_000 }); await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=PlayLand]').click(); }
      land = true;
    } else if (!cast && spell && (react || uiSpell)) {
      if (react) await dragCard(page, spell.data.object_id);
      else { await page.getByRole('region', { name: 'Your hand' }).locator('[data-hand-playable]').filter({ has: page.getByRole('img', { name: 'Opt', exact: true }) }).first().click({ timeout: 10_000 }); await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=CastSpell]').click(); }
      cast = true;
    } else { await expect(pass).toBeEnabled({ timeout: 30_000 }); await pass.click(); }
    await expect.poll(async () => await scryDialog.isVisible() || (await page.evaluate(() => (window as any).__optDiff.snapshots.length)) > prior, { timeout: 40_000 }).toBe(true);
    // A Worker response can arrive before the committed Svelte view; the board
    // generation marker changes only after the corresponding commit.
    if (!react) await expect(page.locator('[data-game-page]')).toBeVisible();
  }
  const scry = page.getByRole('dialog', { name: 'Scry', exact: true });
  await expect(scry).toBeVisible({ timeout: 40_000 });
  const before = await page.evaluate(() => (window as any).__optDiff.snapshots.findLast((s: Snapshot) => (s.state.state ?? s.state).waiting_for.type === 'ScryChoice'));
  if (react) await scry.getByRole('button', { name: 'Top', exact: true }).click();
  else await scry.locator('[data-scry-toggle]').click();
  if (react) await scry.getByRole('button', { name: 'Confirm', exact: true }).click();
  else await scry.locator('[data-scry-confirm]').click();
  await expect.poll(() => page.evaluate(() => (window as any).__optDiff.snapshots.some((s: Snapshot) => { const p = s.state.state ?? s.state; return p.players[0].graveyard.some((id: number) => p.objects[id]?.name === 'Opt'); })), { timeout: 40_000 }).toBe(true);
  const trace = await page.evaluate(() => (window as any).__optDiff);
  const events = trace.outcomes.at(-1)?.result?.events ?? [];
  const normalizedEvents = events.map((e: any) => ({ type: e.type, data: { action: e.data?.action, player_id: e.data?.player_id, scry_top_count: e.data?.scry_top_count, scry_bottom_count: e.data?.scry_bottom_count, object_id: e.data?.object_id, from: e.data?.from, to: e.data?.to } }));
  expect(normalizedEvents.some((e: any) => e.type === 'PlayerPerformedAction' && e.data.action === 'Scry' && e.data.scry_top_count === 0 && e.data.scry_bottom_count === 1)).toBe(true);
  expect(normalizedEvents.some((e: any) => e.type === 'CardDrawn' && e.data.player_id === 0)).toBe(true);
  const select = trace.commands.at(-1);
  if (react) expect(select).toMatchObject({ kind: 'action', action: { type: 'SelectCards', data: { cards: [] } } });
  else expect(select).toMatchObject({ kind: 'interaction', submission: { interactionId: before.legalResult.viewerInteraction.opportunities.find((o: any) => o.response?.type === 'schema' && o.response.data.spec.type === 'select').interactionId, response: { type: 'select', data: { choiceIds: [] } } } });
  const after = trace.snapshots.findLast((s: Snapshot) => { const p = s.state.state ?? s.state; return p.players[0].graveyard.some((id: number) => p.objects[id]?.name === 'Opt'); });
  const stack = trace.snapshots.find((s: Snapshot) => { const p = s.state.state ?? s.state; return p.stack.some((e: any) => p.objects[e.source_id]?.name === 'Opt'); });
  expect(land).toBe(true); expect(cast).toBe(true); expect(stack).toBeTruthy();
  const beforeState = before.state.state ?? before.state, afterState = after.state.state ?? after.state;
  expect(afterState.players[0].hand).not.toContain(beforeState.waiting_for.data.cards[0]);
  await context.close();
  return { stack: normalize(stack), before: normalize(before), after: normalize(after), events: normalizedEvents };
}
test('React and Svelte agree on Opt, scry bottom and draw with the same Worker seed', async ({ browser }) => {
  test.setTimeout(300_000);
  const svelte = await play(browser, false);
  const react = await play(browser, true);
  expect(react).toEqual(svelte);
});
