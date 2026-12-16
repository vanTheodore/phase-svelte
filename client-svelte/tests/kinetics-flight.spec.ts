import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
test.use({ reducedMotion: process.env.PHASE_FLIGHT_REDUCED === '1' ? 'reduce' : 'no-preference' });

// All rows are copied verbatim from committed upstream fixtures; no legality or
// rules override. The tiny card database is test routing, not a card mutation.
function card(key: string) {
  const rows = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
  const row = rows.find(row => row.key === key);
  if (!row || row.card.legalities?.standard !== 'legal') throw new Error(`Missing Standard-legal fixture: ${key}`);
  return row.card;
}
const island = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8')).island;
const cards = { island, forest: card('forest'), 'spectral sailor': card('spectral sailor'), 'llanowar elves': card('llanowar elves'), 'kitesail corsair': card('kitesail corsair'), 'spyglass siren': card('spyglass siren'), 'brineborn cutthroat': card('brineborn cutthroat'), 'creeping peeper': card('creeping peeper'), 'guidelight optimizer': card('guidelight optimizer') };

test('original WebGL controller presents a genuine game and releases all veils', async ({ page, context }) => {
  const attemptVictory = false;
  const exerciseBlock = false;
  test.setTimeout(attemptVictory ? 1_200_000 : 600_000);
  await page.addInitScript((config) => {
    if (config.noWebgl) Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined, configurable: true });
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', priorityPassingMode: 'FullControl', phaseStops: [], animationSpeedMultiplier: 1, cardAnimationStyle: config.classic ? 'classic' : 'webgl', vfxQuality: 'full', masterVolume: 0, sfxVolume: 0, musicVolume: 0 } }));
    (window as any).__visual = { swings: 0, floats: [], traces: [], canvases: 0, veils: 0, veilNodes: [], classics: [] };
    new MutationObserver(records => {
      for (const record of records) {
        const el = record.target as HTMLElement;
        if (record.type === 'attributes' && el.matches?.('[data-card-vfx]') && el.style.visibility === 'visible') (window as any).__visual.canvases++;
        if (record.type === 'attributes' && el.matches?.('[data-permanent-card], [data-hand-card], [data-stack-entry]') && el.style.visibility === 'hidden') {
          (window as any).__visual.veils++;
          (window as any).__visual.veilNodes.push({ id: Number(el.getAttribute('data-object-id') ?? el.getAttribute('data-stack-entry')), surface: el.hasAttribute('data-hand-card') ? 'hand' : el.hasAttribute('data-stack-entry') ? 'stack' : 'battlefield' });
        }
        if (record.type === 'attributes' && el.matches?.('[data-permanent-card]') && el.style.translate && el.style.translate !== 'none') {
          (window as any).__visual.swings++;
          if ((window as any).__visual.traces.length < 20) (window as any).__visual.traces.push(el.style.translate);
        }
        for (const node of record.addedNodes) if (node instanceof HTMLElement) {
          if (node.hasAttribute('data-combat-float')) (window as any).__visual.floats.push(node.textContent);
          if (node.hasAttribute('data-classic-flight')) (window as any).__visual.classics.push({ mode: node.dataset.classicFlight, id: Number(node.dataset.objectId) });
          for (const candidate of [node, ...node.querySelectorAll<HTMLElement>('[data-hand-card], [data-permanent-card], [data-stack-entry]')]) {
            if (candidate.style.visibility !== 'hidden' || !candidate.matches('[data-hand-card], [data-permanent-card], [data-stack-entry]')) continue;
            (window as any).__visual.veilNodes.push({ id: Number(candidate.getAttribute('data-object-id') ?? candidate.getAttribute('data-stack-entry')), surface: candidate.hasAttribute('data-hand-card') ? 'hand' : candidate.hasAttribute('data-stack-entry') ? 'stack' : 'battlefield' });
          }
        }
      }
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] });
    (window as any).__warfare = { seeds: [], receivedSeeds: [], states: [], interactions: [], actions: [], events: [] };
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', ({ data }) => {
          if (data?.type === 'warfareReceivedSeed') (window as any).__warfare.receivedSeeds.push(data.seed);
          const events = data?.data?.outcome?.result?.events;
          if (Array.isArray(events)) for (const event of events) {
            if (event.type === 'ZoneChanged') (window as any).__warfare.events.push({ type: event.type, id: event.data.object_id, from: event.data.from, to: event.data.to });
            if (event.type === 'SpellCast') (window as any).__warfare.events.push({ type: event.type, id: event.data.object_id });
          }
          const pair = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
          const state = pair?.state?.state ?? pair?.state;
          if (state?.waiting_for) (window as any).__warfare.states.push({ waiting: state.waiting_for, turn: state.turn_number, life: state.players?.map((p: any) => p.life), battlefield: state.battlefield });
        });
      }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.type === 'initializeGame') (window as any).__warfare.seeds.push(message.seed);
        if (message?.type === 'mutateLocal' && message.request?.command?.kind === 'action') (window as any).__warfare.actions.push(message.request.command);
        if (message?.type === 'mutateLocal' && message.request?.command?.kind === 'interaction') (window as any).__warfare.interactions.push(message.request.command);
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  }, { classic: process.env.PHASE_FLIGHT_CLASSIC === '1', noWebgl: process.env.PHASE_FLIGHT_NO_WEBGL === '1' });
  // Instrument the actual Worker entry point: this independent listener reports
  // the message after delivery inside the Worker, without changing it or the
  // engine. The normal client ignores the test-only response type.
  await context.route('**/engine-worker-*.js', async route => {
    const response = await route.fetch();
    const body = await response.text();
    await route.fulfill({ response, body: `self.addEventListener('message', e => { if (e.data?.type === 'initializeGame') self.postMessage({ type: 'warfareReceivedSeed', seed: e.data.seed }); });\n${body}` });
  });
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  // Fixture-only visual assets: generic pixels, not card faces. Engine cards
  // and their legality are untouched; both sides of a face load can settle.
  const image = readFileSync(new URL('../../client/public/icons/icon-192.png', import.meta.url));
  const map: Record<string, unknown> = {};
  for (const data of Object.values(cards)) {
    const object = data as any; const key = object.name.toLowerCase();
    const entry = { oracle_id: object.scryfall_oracle_id ?? key, name: object.name, mana_cost: '', cmc: 0, type_line: 'test presentation', colors: [], color_identity: [], keywords: [], face_names: [key], faces: [{ normal: 'https://cards.scryfall.io/normal/test.png', art_crop: 'https://cards.scryfall.io/art_crop/test.png' }] };
    map[key] = entry; map[entry.oracle_id] = entry;
  }
  await context.route('**/scryfall-data.json', route => route.fulfill({ json: map }));
  await context.route('https://cards.scryfall.io/**', route => process.env.PHASE_FLIGHT_IMAGE_FAIL === '1' ? route.abort() : route.fulfill({ body: image, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }));
  await context.route('https://backs.scryfall.io/**', route => route.fulfill({ body: image, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }));

  await page.goto('/game');
  await page.getByLabel('Your deck').fill(attemptVictory ? '36 Island\n4 Spectral Sailor\n4 Kitesail Corsair\n4 Spyglass Siren\n4 Brineborn Cutthroat\n4 Creeping Peeper\n4 Guidelight Optimizer' : exerciseBlock ? '52 Island\n4 Spectral Sailor\n4 Kitesail Corsair' : '56 Island\n4 Spectral Sailor');
  await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves');
  await page.getByLabel('Game seed').fill('117');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 60_000 });
  expect(await page.evaluate(() => (window as any).__warfare.seeds)).toEqual([117]);
  expect(await page.evaluate(() => (window as any).__warfare.receivedSeeds)).toEqual([117]);
  // The opponent may still be completing a simultaneous mulligan after our
  // Keep click. Do not classify that transient snapshot as a player decision.
  await expect.poll(() => page.evaluate(() => (window as any).__warfare.states.at(-1)?.waiting?.type), { timeout: 60_000 }).not.toBe('MulliganDecision');
  let attacks = 0;
  let blockedPair: [number, number] | null = null;
  for (let i = 0; i < (attemptVictory ? 400 : 150); i++) {
    const life = await page.evaluate(() => (window as any).__warfare.states.at(-1)?.life?.[1]);
    const battlefield = await page.evaluate(() => (window as any).__warfare.states.at(-1)?.battlefield as number[] | undefined);
    if (exerciseBlock && blockedPair && battlefield && blockedPair.every(id => !battlefield.includes(id))) break;
    if (!attemptVictory && !exerciseBlock && life < 20) break;
    if (attemptVictory && await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible()) break;
    const attack = page.getByRole('dialog', { name: 'Declare attackers' });
    const discard = page.getByRole('dialog', { name: 'Discard' });
    const block = page.getByRole('dialog', { name: 'Declare blockers' });
    const hand = page.getByRole('region', { name: 'Your hand' });
    const pass = page.locator('[data-action-type=PassPriority]');
    await expect.poll(async () => await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible() || await attack.isVisible() || await block.isVisible() || await discard.isVisible() || await page.locator('[data-pending-decision]').isVisible() || await hand.locator('[data-hand-playable]').first().isVisible() || (await pass.isVisible() && await pass.isEnabled()), { timeout: 40_000 }).toBe(true);
    if (await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible()) break;
    const prior = await page.locator('[data-game-page]').getAttribute('data-snapshot');
    if (await attack.isVisible()) {
      for (const select of await attack.locator('select').all()) {
        const options = select.locator('option');
        if (await options.count() > 1) await select.selectOption({ index: 1 });
      }
      await attack.locator('[data-confirm-attack]').click(); attacks++;
    } else if (await block.isVisible()) {
      // Preserve creatures during the victory attempt unless life is critical;
      // the focused block case intentionally exercises the published edge.
      if (exerciseBlock || life <= 4) {
        const checkbox = block.locator('input[type=checkbox]:enabled').first();
        if (await checkbox.isVisible()) {
          const row = checkbox.locator('..');
          const blocker = Number(await checkbox.locator('xpath=ancestor::fieldset').getAttribute('data-blocker'));
          const text = await row.innerText();
          const target = Number(text.match(/#(\d+)/)?.[1]);
          await checkbox.check();
          if (exerciseBlock && !blockedPair) blockedPair = [blocker, target];
        }
      }
      await expect(block.locator('[data-confirm-block]')).toBeEnabled();
      await block.locator('[data-confirm-block]').click();
    } else if (await discard.isVisible()) {
      for (const card of await discard.locator('[data-discard-card]').all()) { if (await discard.locator('[data-confirm-discard]').isEnabled()) break; await card.click(); }
      await discard.locator('[data-confirm-discard]').click();
    } else if (await page.locator('[data-pending-decision]').isVisible()) {
      throw new Error(`Unsupported decision: ${JSON.stringify(await page.evaluate(() => (window as any).__warfare.states.at(-1)))}`);
    } else {
      const playable = hand.locator('[data-hand-playable]');
      const sailor = playable.filter({ has: page.getByRole('img', { name: 'Spectral Sailor' }) }).first();
      const creature = playable.filter({ hasNot: page.getByRole('img', { name: 'Island' }) }).first();
      const land = playable.filter({ has: page.getByRole('img', { name: 'Island' }) }).first();
      if (await sailor.isVisible() || await creature.isVisible() || await land.isVisible()) {
        const hasSailor = await sailor.isVisible();
        const hasCreature = await creature.isVisible();
        const spell = hasSailor || hasCreature;
        await (hasSailor ? sailor : hasCreature ? creature : land).click();
        await page.getByRole('dialog', { name: 'Card inspection' }).locator(`[data-action-type=${spell ? 'CastSpell' : 'PlayLand'}]`).click();
      } else { await expect(pass).toBeEnabled({ timeout: 30_000 }); await pass.click(); }
    }
    await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', prior!, { timeout: 40_000 });
    console.log(`decision ${i}: ${JSON.stringify(await page.evaluate(() => (window as any).__warfare.states.at(-1)))}`);
  }
  if (exerciseBlock) {
    expect(blockedPair).not.toBeNull();
    const battlefield = await page.evaluate(() => (window as any).__warfare.states.at(-1)?.battlefield as number[]);
    expect(blockedPair!.every(id => !battlefield.includes(id))).toBe(true);
  } else expect(attacks).toBeGreaterThan(0);
  const trace = await page.evaluate(() => (window as any).__warfare);
  if (!exerciseBlock) expect(trace.states.some((state: any) => state.life?.[1] < 20)).toBe(true);
  if (attemptVictory) {
    await expect(page.getByRole('dialog', { name: 'GAME OVER' }).getByRole('heading', { name: 'VICTORY' })).toBeVisible();
    expect(trace.states.some((state: any) => state.waiting?.type === 'GameOver' && state.waiting.data.winner === 0 && state.life?.[1] <= 0)).toBe(true);
    expect(trace.actions.some((action: any) => action.actor === 0 && action.action?.type === 'CastSpell')).toBe(true);
    console.log(`Terminal snapshot: ${JSON.stringify(trace.states.findLast((state: any) => state.waiting?.type === 'GameOver'))}`);
  }
  expect(trace.interactions.some((action: any) => action.actor === 0 && action.submission?.response?.type === 'relations' && action.submission.response.data.relations.length > 0)).toBe(true);
  const visual = await page.evaluate(() => (window as any).__visual);
  console.log('COMBAT VISUAL', JSON.stringify(visual));
  console.log('FLIGHT EVENTS', JSON.stringify(trace.events));
  expect(visual.floats.some((value: string) => value?.startsWith('-'))).toBe(true);
  if (process.env.PHASE_FLIGHT_REDUCED === '1') { expect(visual.swings).toBe(0); expect(visual.canvases).toBe(0); expect(visual.veils).toBe(0); expect(visual.classics).toHaveLength(0); }
  else if (process.env.PHASE_FLIGHT_CLASSIC === '1' || process.env.PHASE_FLIGHT_NO_WEBGL === '1' || process.env.PHASE_FLIGHT_IMAGE_FAIL === '1') {
    expect(visual.classics.some((item: any) => item.mode === 'cast' && trace.events.some((event: any) => event.type === 'SpellCast' && event.id === item.id))).toBe(true);
    if (process.env.PHASE_FLIGHT_CLASSIC === '1' || process.env.PHASE_FLIGHT_NO_WEBGL === '1') { expect(visual.canvases).toBe(0); expect(visual.veils).toBe(0); }
  }
  else {
    expect(visual.swings).toBeGreaterThan(0); expect(visual.canvases).toBeGreaterThan(0); expect(visual.veils).toBeGreaterThan(0);
    expect(visual.veilNodes.some((node: any) => node.surface === 'hand' && trace.events.some((event: any) => event.type === 'ZoneChanged' && event.id === node.id && event.from === 'Hand' && event.to === 'Battlefield'))).toBe(true);
    expect(visual.veilNodes.some((node: any) => node.surface === 'stack' && trace.events.some((event: any) => event.type === 'ZoneChanged' && event.id === node.id && event.from === 'Stack' && event.to === 'Battlefield'))).toBe(true);
  }
  await expect.poll(() => page.locator('[data-permanent-card][style*="visibility: hidden"], [data-hand-card][style*="visibility: hidden"], [data-stack-entry][style*="visibility: hidden"]').count(), { timeout: 12_000 }).toBe(0);
  await page.getByRole('button', { name: 'Close session' }).click();
  await expect(page.locator('[data-combat-particles], [data-combat-float], [data-card-swing-surface], [data-card-vfx], [data-classic-flight]')).toHaveCount(0);
  console.log(`Verified Worker-received initialization seed ${trace.receivedSeeds[0]} and relation submission; blocked pair: ${blockedPair}.`);
});
