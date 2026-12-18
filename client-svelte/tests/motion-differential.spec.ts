import { expect, test, type Browser, type Page } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const output = resolve('../artifacts/symphony', process.env.PHASE_MOTION_REDUCED === '1' ? 'reduced' : 'normal'); mkdirSync(output, { recursive: true });
function fixture(key: string) {
  const card = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(s => JSON.parse(s)).find(r => r.key === key)?.card;
  if (!card || card.legalities?.standard !== 'legal') throw Error(`Missing Standard fixture: ${key}`);
  return card;
}
const cards = Object.fromEntries(['island', 'forest', 'spectral sailor', 'giant growth', 'unsummon', 'llanowar elves'].map(key => [key, fixture(key)]));
async function dragCard(page: Page, id: number) {
  const card = page.locator(`[data-hand-card][data-object-id="${id}"]`);
  await expect(card).toBeVisible({ timeout: 30_000 });
  const point = await page.evaluate(id => {
    const node = document.querySelector(`[data-hand-card][data-object-id="${id}"]`)!; const r = node.getBoundingClientRect();
    for (let fy = .05; fy < .9; fy += .05) for (let fx = .1; fx < .9; fx += .05) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      if (x > 0 && y > 0 && x < innerWidth && y < innerHeight && document.elementFromPoint(x, y)?.closest('[data-hand-card]') === node) return { x, y };
    }
    return null;
  }, id);
  expect(point).not.toBeNull();
  await page.mouse.move(point!.x, point!.y); await page.mouse.down(); await page.mouse.move(point!.x, Math.max(0, point!.y - 330), { steps: 12 }); await page.mouse.up();
}
async function play(browser: Browser, react: boolean) {
  const label = react ? 'react' : 'svelte';
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: process.env.PHASE_MOTION_REDUCED === '1' ? 'reduce' : 'no-preference', recordVideo: { dir: output, size: { width: 1280, height: 720 } } }); const page = await context.newPage();
  const started = Date.now(); let recorded = false;
  await page.addInitScript(({ react }) => {
    const deck = (main_deck: string[]) => ({ main_deck, sideboard: [], commander: [], planar_deck: [], scheme_deck: [], attraction_deck: [], contraption_deck: [], sticker_sheets: [], signature_spell: [], companion: [], printings: [] });
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', nativeEngineEnabled: false, animationSpeedMultiplier: 1, cardAnimationStyle: 'webgl', vfxQuality: 'full', masterVolume: 0, sfxVolume: 0, musicVolume: 0, logPanelLastChoice: 'closed', priorityPassingMode: 'FullControl', phaseStops: [], cardPreviewMode: 'side', boardBackground: 'none' } }));
    if (react) sessionStorage.setItem('phase:draft-deck:stack-differential', JSON.stringify({ player: deck([...Array(24).fill('Island'), ...Array(24).fill('Forest'), ...Array(4).fill('Spectral Sailor'), ...Array(4).fill('Giant Growth'), ...Array(4).fill('Unsummon')]), opponent: deck([...Array(56).fill('Forest'), ...Array(4).fill('Llanowar Elves')]), ai_decks: [], ai_difficulties: ['Medium'] }));
    (window as any).__stackDiff = { seeds: [], snapshots: [], commands: [], outcomes: [] };
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) { super(url, options); this.addEventListener('message', ({ data }) => {
        const trace = (window as any).__stackDiff;
        if (data?.type === 'observedStackSeed') trace.seeds.push(data.seed);
        const snapshot = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
        if (snapshot?.state && snapshot?.legalResult) trace.snapshots.push(snapshot);
        if (data?.data?.outcome) trace.outcomes.push(data.data.outcome);
      }); }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (react && message?.type === 'initializeGame') message = { ...message, seed: 23 };
        if (message?.type === 'mutateLocal') (window as any).__stackDiff.commands.push(message.request?.command);
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  }, { react });
  await context.route('**/engine-worker-*.js', async route => { const response = await route.fetch(); await route.fulfill({ response, body: `self.addEventListener('message', e => { if (e.data?.type === 'initializeGame') self.postMessage({ type: 'observedStackSeed', seed: e.data.seed }); });\n${await response.text()}` }); });
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  const image = readFileSync(new URL('../../client/public/icons/icon-192.png', import.meta.url));
  const map: Record<string, unknown> = {};
  for (const item of Object.values(cards)) {
    const card = item as any; const key = card.name.toLowerCase();
    const entry = { oracle_id: card.scryfall_oracle_id ?? key, name: card.name, mana_cost: '', cmc: 0, type_line: 'test presentation', colors: [], color_identity: [], keywords: [], face_names: [key], faces: [{ normal: 'https://cards.scryfall.io/normal/test.png', art_crop: 'https://cards.scryfall.io/art_crop/test.png' }] };
    map[key] = entry; map[entry.oracle_id] = entry;
  }
  await context.route('**/scryfall-data.json', route => route.fulfill({ json: map }));
  await context.route('https://cards.scryfall.io/**', route => route.fulfill({ body: image, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }));
  await context.route('https://backs.scryfall.io/**', route => route.fulfill({ body: image, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }));
  await context.route('**/scryfall-sets.json', route => route.fulfill({ json: {} }));
  if (react) await page.goto('http://127.0.0.1:4181/game/stack-differential?mode=ai&difficulty=Medium&players=2&first=play');
  else { await page.goto('http://127.0.0.1:4180/game'); await page.getByLabel('Your deck').fill('24 Island\n24 Forest\n4 Spectral Sailor\n4 Giant Growth\n4 Unsummon'); await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves'); await page.getByLabel('Game seed').fill('23'); await page.getByRole('button', { name: 'Start game' }).click(); }
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => (window as any).__stackDiff.seeds), { timeout: 30_000 }).toEqual([23]);
  let sailorId: number | null = null, growthCast = false, responseCast = false;
  for (let i = 0; i < 150; i++) {
    const pass = react ? page.locator('button.corner-action-primary') : page.locator('[data-action-type=PassPriority]');
    const attack = react ? page.getByRole('button', { name: 'Attack with None', exact: true }) : page.getByRole('dialog', { name: 'Declare attackers' });
    const block = react ? page.getByRole('button', { name: 'Block with None', exact: true }) : page.getByRole('dialog', { name: 'Declare blockers' });
    const hand = page.getByRole('region', { name: 'Your hand' });
    await expect.poll(async () => await attack.isVisible() || await block.isVisible() || (await pass.isVisible() && await pass.isEnabled()) || (!react && await hand.locator('[data-hand-playable]').first().isVisible()), { timeout: 45_000 }).toBe(true);
    const prior = await page.evaluate(() => (window as any).__stackDiff.snapshots.length);
    const marker = !react ? await page.locator('[data-game-page]').getAttribute('data-snapshot') : null;
    const snapshot = await page.evaluate(() => (window as any).__stackDiff.snapshots.at(-1)); const state = snapshot.state.state ?? snapshot.state;
    if (responseCast && state.players[0].graveyard.some((id: number) => state.objects[id]?.name === 'Giant Growth')) break;
    const actionFor = (type: string, name: string) => snapshot.legalResult.actions.find((a: any) => a.type === type && state.objects[a.data.object_id]?.name === name);
    const sailor = actionFor('CastSpell', 'Spectral Sailor'), growth = actionFor('CastSpell', 'Giant Growth'), unsummon = actionFor('CastSpell', 'Unsummon');
    const onField = state.battlefield.filter((id: number) => state.objects[id]?.controller === 0 && state.objects[id]?.name === 'Spectral Sailor'); if (onField.length && sailorId === null) sailorId = onField[0];
    const untapped = (name: string) => state.battlefield.some((id: number) => state.objects[id]?.controller === 0 && state.objects[id]?.name === name && !state.objects[id]?.tapped);
    const forest = actionFor('PlayLand', 'Forest'), island = actionFor('PlayLand', 'Island');
    const land = forest && !state.battlefield.some((id: number) => state.objects[id]?.controller === 0 && state.objects[id]?.name === 'Forest') ? forest : island ?? forest;
    const stack = state.stack.map((e: any) => state.objects[e.source_id]?.name);
    if (stack.includes('Giant Growth')) growthCast = true;
    if (stack.includes('Giant Growth') && stack.includes('Unsummon')) responseCast = true;
    if (!recorded && stack.join(',') === 'Giant Growth,Unsummon') {
      for (const entry of state.stack) await expect(page.locator(`[data-stack-entry="${entry.id}"]`)).toBeVisible({ timeout: 30_000 });
      if (!react) {
        const paths = page.locator('[data-stack-target-arc]');
        await expect(paths).toHaveCount(2);
        await expect(paths.first()).toBeVisible();
        expect(await paths.evaluateAll(nodes => nodes.map(node => node.getAttribute('stroke')))).toEqual(['#9CA3AF', '#C9B037']);
        const before = await paths.last().getAttribute('d');
        await page.setViewportSize({ width: 1120, height: 700 });
        await expect.poll(() => paths.last().getAttribute('d')).not.toBe(before);
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.waitForTimeout(200);
      } else {
        // Exercise the same viewport sequence in both clients.
        await page.setViewportSize({ width: 1120, height: 700 });
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.waitForTimeout(200);
      }
      const mark = (Date.now() - started) / 1000;
      await page.screenshot({ path: resolve(output, `${label}-stack.png`) });
      const geometry = await page.evaluate(() => [...document.querySelectorAll('[data-stack-entry]')].map(el => { const r = el.getBoundingClientRect(); return { id: el.getAttribute('data-stack-entry'), x: r.x, y: r.y, width: r.width, height: r.height }; }));
      writeFileSync(resolve(output, `${label}-observation.json`), JSON.stringify({ mark, geometry, reducedMotion: process.env.PHASE_MOTION_REDUCED === '1' }, null, 2));
      recorded = true;
    }
    let chosen: any = null;
    if (growthCast && !responseCast && stack.includes('Giant Growth') && unsummon) { chosen = unsummon; }
    else if (!growthCast && sailorId !== null && untapped('Island') && untapped('Forest') && growth && unsummon) { chosen = growth; }
    else if (sailorId === null && sailor) chosen = sailor;
    else if (!growthCast && land) chosen = land;
    if (await attack.isVisible()) {
      if (react) { await attack.click(); await page.getByRole('button', { name: 'Tap Again: Attack with None' }).click(); }
      else await attack.locator('[data-confirm-attack]').click();
    } else if (await block.isVisible()) {
      if (react) { await block.click(); await page.getByRole('button', { name: 'Tap Again: Block with None' }).click(); }
      else await block.locator('[data-confirm-block]').click();
    } else if (chosen && (react || await page.locator(`[data-hand-playable][data-object-id="${chosen.data.object_id}"]`).isVisible())) {
      if (react) await dragCard(page, chosen.data.object_id);
      else { await page.locator(`[data-hand-playable][data-object-id="${chosen.data.object_id}"]`).click(); await page.getByRole('dialog', { name: 'Card inspection' }).locator(`[data-action-type=${chosen.type}]`).click(); }
    } else { await expect(pass).toBeEnabled({ timeout: 30_000 }); await pass.click(); }
    if (!react) await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', marker!, { timeout: 40_000 });
    else await expect.poll(() => page.evaluate(() => (window as any).__stackDiff.snapshots.length), { timeout: 40_000 }).toBeGreaterThan(prior);
  }
  expect(growthCast).toBe(true); expect(responseCast).toBe(true); expect(sailorId).not.toBeNull();
  const trace = await page.evaluate(() => (window as any).__stackDiff);
  const pairs = trace.snapshots.map((s: any) => s.state.state ?? s.state);
  const paired = pairs.find((s: any) => s.stack.length === 2 && s.stack.map((e: any) => s.objects[e.source_id]?.name).join(',') === 'Giant Growth,Unsummon');
  expect(paired).toBeTruthy();
  const [growthEntry, responseEntry] = paired.stack;
  expect(growthEntry.id).not.toBe(responseEntry.id);
  for (const entry of [growthEntry, responseEntry]) {
    expect(entry.kind.data.ability.targets).toEqual([{ Object: sailorId }]);
    expect(entry.kind.data.ability.target_pins).toEqual([expect.objectContaining({ object_id: sailorId })]);
  }
  expect(pairs.some((s: any) => s.waiting_for.type === 'Priority' && s.waiting_for.data.player === 0 && s.stack.length === 1 && s.stack[0].id === growthEntry.id)).toBe(true);
  const events = trace.outcomes.flatMap((o: any) => o.result?.events ?? []);
  const resolution = events.filter((e: any) => e.type === 'StackResolved' && [growthEntry.id, responseEntry.id].includes(e.data.object_id)).map((e: any) => ({ id: e.data.object_id, outcome: e.data.outcome }));
  expect(resolution).toEqual([{ id: responseEntry.id, outcome: 'Resolved' }, { id: growthEntry.id, outcome: 'AllTargetsIllegal' }]);
  const after = pairs.findLast((s: any) => s.players[0].graveyard.some((id: number) => s.objects[id]?.name === 'Giant Growth'));
  expect(after.battlefield).not.toContain(sailorId); expect(after.players[0].hand).toContain(sailorId);
  expect(events.some((e: any) => e.type === 'ZoneChanged' && e.data.object_id === sailorId && e.data.from === 'Battlefield' && e.data.to === 'Hand')).toBe(true);
  expect(recorded).toBe(true);
  if (!react) await expect(page.locator('[data-stack-target-arcs]')).toHaveCount(0);
  const video = page.video(); await context.close();
  if (video) await video.saveAs(resolve(output, `${label}-full.webm`));
  return { target: sailorId, stack: paired.stack.map((e: any) => ({ id: e.id, source: e.source_id, targets: e.kind.data.ability.targets, targetPins: e.kind.data.ability.target_pins })), resolution,
    hand: after.players[0].hand.map((id: number) => ({ id, name: after.objects[id]?.name })), grave: after.players[0].graveyard.map((id: number) => ({ id, name: after.objects[id]?.name })) };
}
test('records equivalent genuine two-spell stack in React and Svelte', async ({ browser }) => {
  test.setTimeout(600_000);
  if (process.env.PHASE_MOTION_REACT_ONLY === '1') { await play(browser, true); return; }
  const svelte = await play(browser, false); const react = await play(browser, true);
  expect(react).toEqual(svelte);
  const reactGeometry = JSON.parse(readFileSync(resolve(output, 'react-observation.json'), 'utf8')).geometry;
  const svelteGeometry = JSON.parse(readFileSync(resolve(output, 'svelte-observation.json'), 'utf8')).geometry;
  expect(svelteGeometry.map((item: any) => item.id)).toEqual(reactGeometry.map((item: any) => item.id));
  for (let i = 0; i < reactGeometry.length; i++) {
    for (const [key, tolerance] of [['x', 3], ['y', 10], ['width', 2], ['height', 2]] as const) {
      expect(Math.abs(svelteGeometry[i][key] - reactGeometry[i][key]), `${key} of entry ${i}`).toBeLessThanOrEqual(tolerance);
    }
  }
});
