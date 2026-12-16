import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { formatMetadata } from '../../client/src/data/formatRegistry';
import { expandParsedDeck } from '../../client/src/services/deckParser';

// All rows are copied verbatim from committed upstream fixtures; no legality or
// rules override. The tiny card database is test routing, not a card mutation.
function card(key: string) {
  const rows = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
  const row = rows.find(row => row.key === key);
  if (!row || row.card.legalities?.standard !== 'legal') throw new Error(`Missing Standard-legal fixture: ${key}`);
  return row.card;
}
const island = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8')).island;
const cards = { island, forest: card('forest'), 'spectral sailor': card('spectral sailor'), 'llanowar elves': card('llanowar elves'), 'kitesail corsair': card('kitesail corsair'), 'spyglass siren': card('spyglass siren'), 'brineborn cutthroat': card('brineborn cutthroat'), 'creeping peeper': card('creeping peeper'), 'guidelight optimizer': card('guidelight optimizer'), opt: card('opt'), unsummon: card('unsummon') };

test('saved mixed deck travels from dashboard through combat to the engine result', async ({ page, context }) => {
  const attemptVictory = true;
  const exerciseBlock = process.env.PHASE_WARFARE_BLOCK === '1';
  test.setTimeout(attemptVictory ? 1_200_000 : 600_000);
  await page.addInitScript(() => {
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', priorityPassingMode: 'FullControl', phaseStops: [], animationSpeedMultiplier: 0, masterVolume: 0, sfxVolume: 0, musicVolume: 0 } }));
    (window as any).__warfare = { seeds: [], receivedSeeds: [], states: [], interactions: [], actions: [], initializations: [], terminations: 0, hands: [], graveyards: [] };
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', ({ data }) => {
          if (data?.type === 'warfareReceivedSeed') (window as any).__warfare.receivedSeeds.push(data.seed);
          const pair = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
          const state = pair?.state?.state ?? pair?.state;
          if (state?.waiting_for) {
            (window as any).__warfare.states.push({ waiting: state.waiting_for, turn: state.turn_number, life: state.players?.map((p: any) => p.life), battlefield: state.battlefield });
            (window as any).__warfare.hands.push(state.players[0].hand.map((id: number) => state.objects[id]?.name));
            (window as any).__warfare.graveyards.push(state.players[0].graveyard.map((id: number) => state.objects[id]?.name));
          }
        });
      }
      terminate() { (window as any).__warfare.terminations++; return super.terminate(); }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.type === 'initializeGame') { (window as any).__warfare.seeds.push(message.seed); (window as any).__warfare.initializations.push(message); }
        if (message?.type === 'mutateLocal' && message.request?.command?.kind === 'action') (window as any).__warfare.actions.push(message.request.command);
        if (message?.type === 'mutateLocal' && message.request?.command?.kind === 'interaction') (window as any).__warfare.interactions.push(message.request.command);
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  });
  // Instrument the actual Worker entry point: this independent listener reports
  // the message after delivery inside the Worker, without changing it or the
  // engine. The normal client ignores the test-only response type.
  await context.route('**/engine-worker-*.js', async route => {
    const response = await route.fetch();
    const body = await response.text();
    await route.fulfill({ response, body: `self.addEventListener('message', e => { if (e.data?.type === 'initializeGame') self.postMessage({ type: 'warfareReceivedSeed', seed: e.data.seed }); });\n${body}` });
  });
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/');
  await page.getByRole('link', { name: /Decks —/ }).click();
  await page.getByRole('link', { name: 'Create deck' }).click();
  await page.getByLabel('Deck name').fill('Ascension mixed');
  await page.getByLabel('Deck list to import').fill('4 Opt\n4 Unsummon\n4 Spectral Sailor\n4 Kitesail Corsair\n4 Spyglass Siren\n4 Brineborn Cutthroat\n4 Creeping Peeper\n32 Island');
  await page.getByRole('button', { name: 'Import into editor' }).click();
  await page.getByRole('button', { name: 'Save deck' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible({ timeout: 60_000 });
  await page.goto('/my-decks');
  const deck = page.locator('li').filter({ has: page.getByRole('heading', { name: 'Ascension mixed', exact: true }) });
  await deck.getByRole('link', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Remove one Island from main' }).click();
  await page.getByRole('button', { name: 'Add one Island to main' }).click();
  await page.getByRole('button', { name: 'Save deck' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible({ timeout: 60_000 });
  await page.goto('/my-decks');
  await deck.getByRole('button', { name: 'Set active' }).click();
  await page.getByRole('link', { name: 'Game setup' }).click();
  await expect(page.getByLabel('Saved deck')).toHaveValue('Ascension mixed');
  await expect(page.getByLabel('Game format')).toHaveValue('Standard');
  await page.getByLabel('First player').selectOption('play');
  await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves');
  await page.getByLabel('Game seed').fill('117');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 60_000 });
  expect(await page.evaluate(() => (window as any).__warfare.seeds)).toEqual([117]);
  expect(await page.evaluate(() => (window as any).__warfare.receivedSeeds)).toEqual([117]);
  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Ascension mixed')!));
  const initialized = await page.evaluate(() => (window as any).__warfare.initializations[0]);
  expect(initialized.deckData.player).toEqual(expandParsedDeck(persisted));
  expect(initialized.formatConfig).toEqual(formatMetadata('Standard')!.default_config);
  expect(initialized.matchConfig.match_type).toBe('Bo1');
  expect(initialized.firstPlayer).toBe(0);
  // The opponent may still be completing a simultaneous mulligan after our
  // Keep click. Do not classify that transient snapshot as a player decision.
  await expect.poll(() => page.evaluate(() => (window as any).__warfare.states.at(-1)?.waiting?.type), { timeout: 60_000 }).not.toBe('MulliganDecision');
  let attacks = 0, scries = 0;
  let blockedPair: [number, number] | null = null;
  for (let i = 0; i < (attemptVictory ? 400 : 150); i++) {
    const life = await page.evaluate(() => (window as any).__warfare.states.at(-1)?.life?.[1]);
    const battlefield = await page.evaluate(() => (window as any).__warfare.states.at(-1)?.battlefield as number[] | undefined);
    if (exerciseBlock && blockedPair && battlefield && blockedPair.every(id => !battlefield.includes(id))) break;
    if (!attemptVictory && !exerciseBlock && life < 20) break;
    if (attemptVictory && await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible()) break;
    const attack = page.getByRole('dialog', { name: 'Declare attackers' });
    const discard = page.getByRole('dialog', { name: 'Discard' });
    const scry = page.getByRole('dialog', { name: 'Scry', exact: true });
    const block = page.getByRole('dialog', { name: 'Declare blockers' });
    const hand = page.getByRole('region', { name: 'Your hand' });
    const pass = page.locator('[data-action-type=PassPriority]');
    await expect.poll(async () => await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible() || await attack.isVisible() || await block.isVisible() || await discard.isVisible() || await scry.isVisible() || await page.locator('[data-pending-decision]').isVisible() || await hand.locator('[data-hand-playable]').first().isVisible() || (await pass.isVisible() && await pass.isEnabled()), { timeout: 40_000 }).toBe(true);
    if (await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible()) break;
    const prior = await page.locator('[data-game-page]').getAttribute('data-snapshot');
    if (await scry.isVisible()) {
      await scry.locator('[data-scry-confirm]').click(); scries++;
    } else if (await attack.isVisible()) {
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
      const creature = playable.filter({ hasNot: page.getByRole('img', { name: /^(Island|Opt|Unsummon)$/ }) }).first();
      const opt = playable.filter({ has: page.getByRole('img', { name: 'Opt', exact: true }) }).first();
      const land = playable.filter({ has: page.getByRole('img', { name: 'Island' }) }).first();
      if (await sailor.isVisible() || await creature.isVisible() || await opt.isVisible() || await land.isVisible()) {
        const hasSailor = await sailor.isVisible();
        const hasCreature = await creature.isVisible();
        const hasOpt = await opt.isVisible();
        const spell = hasSailor || hasCreature || hasOpt;
        await (hasOpt ? opt : hasSailor ? sailor : hasCreature ? creature : land).click();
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
    expect(scries, `hand history: ${JSON.stringify(trace.hands)}`).toBeGreaterThan(0);
    expect(trace.graveyards.some((names: string[]) => names.includes('Opt'))).toBe(true);
    const terminations = await page.evaluate(() => (window as any).__warfare.terminations);
    await page.getByRole('dialog', { name: 'GAME OVER' }).getByRole('button', { name: 'Close session' }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__warfare.terminations)).toBeGreaterThan(terminations);
    await expect(page.getByRole('region', { name: 'Game setup' })).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Ascension mixed')!).main.reduce((sum: number, row: any) => sum + row.count, 0))).toBe(60);
    console.log(`Terminal snapshot: ${JSON.stringify(trace.states.findLast((state: any) => state.waiting?.type === 'GameOver'))}`);
  }
  expect(trace.interactions.some((action: any) => action.actor === 0 && action.submission?.response?.type === 'relations' && action.submission.response.data.relations.length > 0)).toBe(true);
  console.log(`Verified Worker-received initialization seed ${trace.receivedSeeds[0]} and relation submission; blocked pair: ${blockedPair}.`);
});
