import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

function fixture(key: string) {
  const rows = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
  const card = rows.find(row => row.key === key)?.card;
  if (!card || card.legalities?.standard !== 'legal') throw Error(`Missing Standard fixture: ${key}`);
  return card;
}
const base = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));
const cards = { island: base.island, forest: fixture('forest'), 'spectral sailor': fixture('spectral sailor'), 'kitesail corsair': fixture('kitesail corsair'), 'spyglass siren': fixture('spyglass siren'), 'brineborn cutthroat': fixture('brineborn cutthroat'), unsummon: fixture('unsummon'), 'guidelight optimizer': fixture('guidelight optimizer'), 'llanowar elves': fixture('llanowar elves') };

test('a genuine Unsummon targets a creature and returns it to hand', async ({ page, context }) => {
  const exerciseCancel = process.env.PHASE_ARCANA_CANCEL === '1';
  const manual = process.env.PHASE_ARCANA_MANUAL === '1';
  test.setTimeout(600_000);
  await page.addInitScript(() => {
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', priorityPassingMode: 'FullControl', phaseStops: [], animationSpeedMultiplier: 0, masterVolume: 0, sfxVolume: 0, musicVolume: 0 } }));
    (window as any).__arcana = { receivedSeeds: [], snapshots: [], commands: [] };
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', ({ data }) => {
          if (data?.type === 'arcanaSeed') (window as any).__arcana.receivedSeeds.push(data.seed);
          const snapshot = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
          const state = snapshot?.state?.state ?? snapshot?.state;
          if (state?.waiting_for) (window as any).__arcana.snapshots.push({ state, legalResult: snapshot.legalResult });
        });
      }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.type === 'mutateLocal') (window as any).__arcana.commands.push(message.request?.command);
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  });
  // Observe the received seed inside the Worker, without changing game input.
  await context.route('**/engine-worker-*.js', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `self.addEventListener('message', e => { if (e.data?.type === 'initializeGame') self.postMessage({ type: 'arcanaSeed', seed: e.data.seed }); });\n${await response.text()}` });
  });
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/game');
  await page.getByLabel('Your deck').fill('36 Island\n4 Spectral Sailor\n4 Kitesail Corsair\n4 Spyglass Siren\n4 Brineborn Cutthroat\n4 Unsummon\n4 Guidelight Optimizer');
  await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves');
  await page.getByLabel('Game seed').fill('4');
  if (manual) await page.getByLabel('Mana payment').selectOption('manual');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 60_000 });
  expect(await page.evaluate(() => (window as any).__arcana.receivedSeeds)).toEqual([4]);
  await expect.poll(() => page.evaluate(() => (window as any).__arcana.snapshots.at(-1)?.state.waiting_for.type), { timeout: 60_000 }).not.toBe('MulliganDecision');
  let cast = false;
  let cancelledInteraction: string | null = null;
  let chosenId: number | null = null;
  let chosenName = '';
  let beforeHandCount = 0;
  for (let i = 0; i < 180; i++) {
    const mana = page.getByRole('dialog', { name: 'Pay mana' });
    const target = page.getByRole('dialog', { name: 'Choose targets' });
    const attack = page.getByRole('dialog', { name: 'Declare attackers' });
    const block = page.getByRole('dialog', { name: 'Declare blockers' });
    const discard = page.getByRole('dialog', { name: 'Discard' });
    const hand = page.getByRole('region', { name: 'Your hand' });
    const pass = page.locator('[data-action-type=PassPriority]');
    await expect.poll(async () => await mana.isVisible() || await target.isVisible() || await attack.isVisible() || await block.isVisible() || await discard.isVisible() || await page.locator('[data-pending-decision]').isVisible() || await hand.locator('[data-hand-playable]').first().isVisible() || (await pass.isVisible() && await pass.isEnabled()) || await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible(), { timeout: 40_000 }).toBe(true);
    const previous = await page.locator('[data-game-page]').getAttribute('data-snapshot');
    if (await mana.isVisible()) {
      const source = mana.locator('[data-mana-choice=tapLandForMana], [data-mana-choice=activateManaSource]').first();
      if (await source.isVisible()) await source.click();
      else await mana.locator('[data-mana-choice=passPriority]').click();
    } else if (await target.isVisible()) {
      const interaction = await page.evaluate(() => (window as any).__arcana.snapshots.findLast((snapshot: any) => snapshot.state.waiting_for.type === 'TargetSelection')?.legalResult?.viewerInteraction?.opportunities.find((opportunity: any) => opportunity.response?.data?.spec?.type === 'sequence')?.interactionId as string | undefined);
      expect(interaction).toBeTruthy();
      console.log(`target choices: ${JSON.stringify(await target.locator('[data-target-choice]').allTextContents())}, cancel=${await target.locator('[data-cancel-target]').isVisible()}`);
      if (exerciseCancel && cancelledInteraction === null) {
        cancelledInteraction = interaction!;
        await expect(target.locator('[data-cancel-target]')).toBeVisible();
        await target.locator('[data-cancel-target]').click();
        cast = false;
      } else {
        if (exerciseCancel) {
          expect(interaction).not.toBe(cancelledInteraction);
          await expect(target.locator('[data-target-choice][aria-pressed=true]')).toHaveCount(0);
        }
        const choice = target.locator('[data-target-choice]').filter({ hasText: /Spectral Sailor|Spyglass Siren|Kitesail Corsair|Brineborn Cutthroat|Guidelight Optimizer/ }).first();
        await expect(choice).toBeVisible();
        const text = await choice.innerText();
        chosenId = Number(text.match(/#(\d+)/)?.[1]);
        chosenName = text.replace(/ #\d+$/, '');
        beforeHandCount = await page.evaluate(name => { const state = (window as any).__arcana.snapshots.at(-1).state; return state.players[0].hand.filter((id: number) => state.objects[id]?.name === name).length; }, chosenName);
        await choice.click();
        await target.locator('[data-confirm-target]').click();
      }
    } else if (await attack.isVisible()) await attack.locator('[data-confirm-attack]').click();
    else if (await block.isVisible()) await block.locator('[data-confirm-block]').click();
    else if (await discard.isVisible()) {
      for (const card of await discard.locator('[data-discard-card]').all()) { if (await discard.locator('[data-confirm-discard]').isEnabled()) break; await card.click(); }
      await discard.locator('[data-confirm-discard]').click();
    } else if (await page.locator('[data-pending-decision]').isVisible()) {
      const last = await page.evaluate(() => (window as any).__arcana.snapshots.at(-1));
      throw Error(`Unsupported decision ${JSON.stringify({ waiting: last?.state?.waiting_for, legalResult: last?.legalResult })}`);
    } else if (await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible()) break;
    else {
      const playable = hand.locator('[data-hand-playable]');
      const unsummon = playable.filter({ has: page.getByRole('img', { name: 'Unsummon' }) }).first();
      const creature = playable.filter({ hasNot: page.getByRole('img', { name: 'Island' }) }).filter({ hasNot: page.getByRole('img', { name: 'Unsummon' }) }).first();
      const land = playable.filter({ has: page.getByRole('img', { name: 'Island' }) }).first();
      const yourCreature = page.getByRole('region', { name: 'You', exact: true }).getByRole('button', { name: /Inspect (Spectral Sailor|Spyglass Siren|Kitesail Corsair|Brineborn Cutthroat|Guidelight Optimizer)/ });
      const creatures = page.getByRole('region', { name: 'Permanents' }).getByRole('button', { name: /Inspect (Spectral Sailor|Spyglass Siren|Kitesail Corsair|Brineborn Cutthroat|Guidelight Optimizer|Llanowar Elves)/ });
      if (!cast && await unsummon.isVisible() && await yourCreature.count() > 0 && await creatures.count() > 1) {
        await unsummon.click(); await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=CastSpell]').click(); cast = true;
      } else if (await creature.isVisible() || await land.isVisible()) {
        const spell = await creature.isVisible();
        await (spell ? creature : land).click();
        await page.getByRole('dialog', { name: 'Card inspection' }).locator(`[data-action-type=${spell ? 'CastSpell' : 'PlayLand'}]`).click();
      } else { await expect(pass).toBeEnabled({ timeout: 30_000 }); await pass.click(); }
    }
    await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', previous!, { timeout: 40_000 });
    const result = await page.evaluate(({ chosenId, chosenName, beforeHandCount }) => {
      const states = (window as any).__arcana.snapshots.map((s: any) => s.state);
      const current = states.at(-1);
      return { turn: current?.turn_number, waiting: current?.waiting_for?.type, stack: current?.stack?.map((s: any) => current.objects[s.source_id]?.name), bounced: chosenId !== null && !current.battlefield.includes(chosenId) && current.players[0].hand.filter((id: number) => current.objects[id]?.name === chosenName).length === beforeHandCount + 1, grave: current?.players[0]?.graveyard?.map((id: number) => current.objects[id]?.name) };
    }, { chosenId, chosenName, beforeHandCount });
    console.log(`decision ${i}: ${JSON.stringify(result)}`);
    if (cast && result.grave?.includes('Unsummon')) break;
  }
  expect(cast).toBe(true); expect(chosenId).not.toBeNull();
  if (exerciseCancel) expect(cancelledInteraction).toBeTruthy();
  const trace = await page.evaluate(() => (window as any).__arcana);
  expect(trace.snapshots.some((x: any) => x.state.stack?.some((entry: any) => x.state.objects[entry.source_id]?.name === 'Unsummon'))).toBe(true);
  const after = trace.snapshots.at(-1).state;
  expect(after.battlefield).not.toContain(chosenId);
  expect(after.players[0].hand.filter((id: number) => after.objects[id]?.name === chosenName)).toHaveLength(beforeHandCount + 1);
  expect(after.players[0].graveyard.map((id: number) => after.objects[id]?.name)).toContain('Unsummon');
  if (manual) {
    // Match choices to the exact published offer while Unsummon is pending,
    // rather than counting unrelated choices from the creature cast.
    const matching = (code: string) => trace.commands.some((command: any) => command?.kind === 'interaction' && command.submission?.response?.type === 'choose' && trace.snapshots.some((snapshot: any) => snapshot.state.waiting_for.type === 'ManaPayment' && snapshot.state.stack.some((entry: any) => snapshot.state.objects[entry.source_id]?.name === 'Unsummon') && snapshot.legalResult?.viewerInteraction?.opportunities.some((opportunity: any) => opportunity.interactionId === command.submission.interactionId && opportunity.response?.type === 'exactChoices' && opportunity.response.data.choices.some((choice: any) => choice.id === command.submission.response.data.choiceId && choice.surfaces.some((surface: any) => surface.type === 'action' && surface.data.code === code)))));
    expect(matching('tapLandForMana')).toBe(true);
    expect(matching('passPriority')).toBe(true);
    expect(trace.snapshots.some((snapshot: any) => snapshot.state.waiting_for.type === 'ManaPayment' && snapshot.state.stack.some((entry: any) => snapshot.state.objects[entry.source_id]?.name === 'Unsummon') && snapshot.state.players[0].mana_pool.mana.length > 0)).toBe(true);
  }
  expect(trace.commands.some((command: any) => command?.kind === 'interaction' && command.submission?.response?.type === 'sequence' && command.submission.response.data.choiceIds.length === 1)).toBe(true);
});
