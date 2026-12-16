import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
function fixture(key: string) {
  const card = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(s => JSON.parse(s)).find(r => r.key === key)?.card;
  if (!card || card.legalities?.standard !== 'legal') throw Error(`Missing Standard fixture: ${key}`);
  return card;
}
const cards = { plains: fixture('plains'), forest: fixture('forest'), 'llanowar elves': fixture('llanowar elves'), 'savannah lions': fixture('savannah lions'), 'predictive preparations': fixture('predictive preparations') };
test('Predictive Preparations targets two creatures and puts counters on each', async ({ page, context }) => {
  test.setTimeout(360_000);
  const oneTarget = process.env.PHASE_PREP_ONE === '1';
  const cancelPayment = process.env.PHASE_PREP_CANCEL === '1';
  const manual = process.env.PHASE_PREP_MANUAL === '1' || cancelPayment;
  const kinetics = !!process.env.PHASE_PREP_KINETICS;
  const reduced = process.env.PHASE_PREP_KINETICS === '1';
  if (kinetics) await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await page.addInitScript(({ kinetics }) => {
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', priorityPassingMode: 'FullControl', phaseStops: [], animationSpeedMultiplier: kinetics ? 1 : 0, masterVolume: 0, sfxVolume: 0, musicVolume: 0 } }));
    (window as any).__prep = { seeds: [], snapshots: [], commands: [], outcomes: [], animations: [] };
    if (kinetics) {
      const native = Element.prototype.animate;
      Element.prototype.animate = function(keyframes, options) {
        if (this.hasAttribute('data-pt-float') || this.hasAttribute('data-permanent-card')) {
          (window as any).__prep.animations.push({ float: this.hasAttribute('data-pt-float'), text: this.textContent, frames: keyframes });
        }
        return native.call(this, keyframes, options);
      };
    }
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) { super(url, options); this.addEventListener('message', ({ data }) => {
        if (data?.type === 'prepSeed') (window as any).__prep.seeds.push(data.seed);
        const snapshot = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
        const state = snapshot?.state?.state ?? snapshot?.state;
        if (state?.waiting_for) (window as any).__prep.snapshots.push({ state, legalResult: snapshot.legalResult });
        if (data?.data?.outcome) (window as any).__prep.outcomes.push(data.data.outcome);
      }); }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.type === 'mutateLocal') (window as any).__prep.commands.push(message.request?.command);
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  }, { kinetics });
  await context.route('**/engine-worker-*.js', async route => { const response = await route.fetch(); await route.fulfill({ response, body: `self.addEventListener('message', e => { if (e.data?.type === 'initializeGame') self.postMessage({ type: 'prepSeed', seed: e.data.seed }); });\n${await response.text()}` }); });
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await page.goto('/game');
  await page.getByLabel('Your deck').fill('52 Plains\n4 Savannah Lions\n4 Predictive Preparations');
  await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves');
  await page.getByLabel('Game seed').fill('117');
  if (manual) await page.getByLabel('Mana payment').selectOption('manual');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 60_000 });
  expect(await page.evaluate(() => (window as any).__prep.seeds)).toEqual([117]);
  await expect.poll(() => page.evaluate(() => (window as any).__prep.snapshots.at(-1)?.state.waiting_for.type), { timeout: 60_000 }).not.toBe('MulliganDecision');
  let cast = false; let targets: number[] = []; let slotsChosen = 0; let paymentSource = ''; let taps = 0; let undone = false; let cancelledPaymentId = ''; let replacementPaymentId = '';
  for (let i = 0; i < 170; i++) {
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
      const source = await page.evaluate(() => { const s=(window as any).__prep.snapshots.at(-1).state; return s.objects[s.stack.at(-1)?.source_id]?.name; });
      if (paymentSource !== source) { paymentSource = source; taps = 0; }
      if (source === 'Predictive Preparations') await expect(mana).toContainText('Mana cost:');
      const undo = mana.locator('[data-mana-choice=untapLandForMana]').first();
      if (source === 'Predictive Preparations' && taps === 1 && cancelPayment && !cancelledPaymentId) {
        cancelledPaymentId = await page.evaluate(() => (window as any).__prep.snapshots.at(-1).legalResult.viewerInteraction.opportunities.find((o: any) => o.response?.type === 'exactChoices')?.interactionId);
        await mana.locator('[data-mana-choice=cancelCast]').click();
        cast = false; targets = []; slotsChosen = 0; paymentSource = ''; taps = 0;
      } else if (source === 'Predictive Preparations' && taps === 1 && !undone) {
        replacementPaymentId = await page.evaluate(() => (window as any).__prep.snapshots.at(-1).legalResult.viewerInteraction.opportunities.find((o: any) => o.response?.type === 'exactChoices')?.interactionId);
        await expect(undo).toBeVisible(); await undo.click(); undone = true; taps--;
      } else if (taps < (source === 'Predictive Preparations' && !cancelledPaymentId ? 2 : 1)) {
        await mana.locator('[data-mana-choice=tapLandForMana]').first().click({ timeout: 10_000 }); taps++;
      } else await mana.locator('[data-mana-choice=passPriority]').click();
    } else if (await target.isVisible()) {
      const choices = target.locator('[data-target-choice]');
      const texts = await choices.allTextContents();
      console.log(`target slot ${targets.length + 1}: ${JSON.stringify(texts)}`);
      slotsChosen++;
      if (oneTarget && slotsChosen === 2) {
        await expect(target.locator('[data-confirm-target]')).toBeEnabled();
      } else {
        const next = texts.findIndex(text => !targets.includes(Number(text.match(/#(\d+)/)?.[1])));
        expect(next).toBeGreaterThanOrEqual(0);
        targets.push(Number(texts[next].match(/#(\d+)/)?.[1]));
        await choices.nth(next).click();
      }
      await target.locator('[data-confirm-target]').click();
    } else if (await attack.isVisible()) await attack.locator('[data-confirm-attack]').click();
    else if (await block.isVisible()) await block.locator('[data-confirm-block]').click();
    else if (await discard.isVisible()) { for (const c of await discard.locator('[data-discard-card]').all()) { if (await discard.locator('[data-confirm-discard]').isEnabled()) break; await c.click(); } await discard.locator('[data-confirm-discard]').click(); }
    else if (await page.locator('[data-pending-decision]').isVisible()) throw Error(`Unported ${JSON.stringify(await page.evaluate(() => (window as any).__prep.snapshots.at(-1)))}`);
    else if (await page.getByRole('dialog', { name: 'GAME OVER' }).isVisible()) break;
    else {
      const playable = hand.locator('[data-hand-playable]');
      const spell = playable.filter({ has: page.getByRole('img', { name: 'Predictive Preparations' }) }).first();
      const creature = playable.filter({ has: page.getByRole('img', { name: 'Savannah Lions' }) }).first();
      const land = playable.filter({ has: page.getByRole('img', { name: 'Plains' }) }).first();
      const count = await page.getByRole('region', { name: 'Permanents' }).getByRole('button', { name: /Inspect (Savannah Lions|Llanowar Elves)/ }).count();
      if (!cast && count >= 2 && await spell.isVisible()) { await spell.click(); await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=CastSpell]').click(); cast = true; }
      else if (await creature.isVisible()) { await creature.click(); await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=CastSpell]').click(); }
      else if (await land.isVisible()) { await land.click(); await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=PlayLand]').click(); }
      else { await expect(pass).toBeEnabled({ timeout: 30_000 }); await pass.click(); }
    }
    await expect(page.locator('[data-game-page]')).not.toHaveAttribute('data-snapshot', previous!, { timeout: 40_000 });
    const current = await page.evaluate(() => (window as any).__prep.snapshots.at(-1)?.state);
    console.log(`step ${i} turn=${current?.turn_number} waiting=${current?.waiting_for?.type} stack=${current?.stack?.map((e: any) => current.objects[e.source_id]?.name)}`);
    if (cast && slotsChosen === 2 && current.players[0].graveyard.some((id: number) => current.objects[id]?.name === 'Predictive Preparations')) break;
  }
  if (manual) expect(undone).toBe(true);
  if (cancelPayment) { expect(cancelledPaymentId).toBeTruthy(); expect(replacementPaymentId).toBeTruthy(); expect(replacementPaymentId).not.toBe(cancelledPaymentId); }
  expect(cast).toBe(true); expect(targets).toHaveLength(oneTarget ? 1 : 2); expect(new Set(targets).size).toBe(targets.length);
  const trace = await page.evaluate(() => (window as any).__prep);
  if (kinetics) {
    const floats = trace.animations.filter((row: any) => row.float);
    expect(floats.length).toBeGreaterThanOrEqual(2);
    expect(floats.every((row: any) => row.text === '+1/+1')).toBe(true);
    if (reduced) {
      expect(floats.every((row: any) => row.frames.every((frame: any) => frame.translate === '0 0' || frame.translate === '0 0px'))).toBe(true);
      expect(trace.animations.some((row: any) => !row.float && row.frames.every((frame: any) => frame.outline))).toBe(true);
    } else {
      expect(floats.every((row: any) => row.frames.some((frame: any) => frame.translate === '0 -50px'))).toBe(true);
      expect(trace.animations.some((row: any) => !row.float && row.frames.some((frame: any) => frame.boxShadow?.includes('251,191,36')))).toBe(true);
    }
    await page.getByRole('button', { name: 'Close session' }).click();
    await expect(page.locator('[data-pt-float]')).toHaveCount(0);
  }
  const prompts = trace.snapshots.filter((s: any) => s.state.waiting_for.type === 'TargetSelection');
  const slots = new Map(prompts.map((p: any) => [p.state.waiting_for.data.selection.current_slot, p]));
  expect(slots.size).toBe(2);
  for (const prompt of slots.values() as Iterable<any>) {
    const opportunity = prompt.legalResult.viewerInteraction.opportunities.find((o: any) => o.response?.type === 'schema' && o.response.data.spec.type === 'sequence');
    const optional = prompt.state.waiting_for.data.selection.current_slot === 1 && oneTarget;
    if (optional) expect(opportunity.response.data.spec.data.min).toBe(0);
    expect(trace.commands.some((c: any) => c?.kind === 'interaction' && c.submission?.interactionId === opportunity.interactionId && c.submission.response?.type === 'sequence' && c.submission.response.data.choiceIds.length === (optional ? 0 : 1))).toBe(true);
  }
  if (cancelPayment) {
    const cancelled = trace.snapshots.findIndex((s: any) => s.state.waiting_for.type === 'ManaPayment' && s.legalResult?.viewerInteraction?.opportunities.some((o: any) => o.interactionId === cancelledPaymentId));
    expect(cancelled).toBeGreaterThanOrEqual(0);
    expect(trace.snapshots.slice(cancelled + 1).some((s: any) => s.state.waiting_for.type === 'Priority' && s.state.players[0].mana_pool.mana.length >= 1 && s.state.players[0].hand.some((id: number) => s.state.objects[id]?.name === 'Predictive Preparations'))).toBe(true);
  }
  if (manual) {
    const payments = trace.commands.flatMap((command: any) => {
      if (command?.kind !== 'interaction' || command.submission?.response?.type !== 'choose') return [];
      const snapshot = trace.snapshots.find((s: any) => s.state.waiting_for.type === 'ManaPayment' && s.state.stack.some((entry: any) => s.state.objects[entry.source_id]?.name === 'Predictive Preparations') && s.legalResult?.viewerInteraction?.opportunities.some((o: any) => o.interactionId === command.submission.interactionId));
      const choice = snapshot?.legalResult.viewerInteraction.opportunities.find((o: any) => o.interactionId === command.submission.interactionId)?.response?.data?.choices.find((c: any) => c.id === command.submission.response.data.choiceId);
      if (!choice) return [];
      return [{ code: choice.surfaces.find((surface: any) => surface.type === 'action')?.data.code, source: choice.surfaces.find((surface: any) => surface.type === 'object' && surface.data.role === 'source')?.data.reference }];
    });
    const taps = payments.filter((p: any) => p.code === 'tapLandForMana');
    expect(taps).toHaveLength(3); expect(new Set(taps.map((p: any) => p.source)).size).toBe(2);
    expect(payments.filter((p: any) => p.code === 'cancelCast')).toHaveLength(cancelPayment ? 1 : 0);
    expect(payments.filter((p: any) => p.code === 'untapLandForMana')).toHaveLength(1);
    expect(payments.filter((p: any) => p.code === 'passPriority')).toHaveLength(1);
    expect(trace.snapshots.some((s: any) => s.state.waiting_for.type === 'ManaPayment' && s.state.pending_cast?.cost?.generic === 1 && s.state.pending_cast?.cost?.shards?.includes('White') && s.state.players[0].mana_pool.mana.length >= 2)).toBe(true);
  }
  const after = trace.snapshots.at(-1).state;
  for (const id of targets) expect(after.objects[id]?.counters?.P1P1).toBe(1);
  expect(after.players[0].graveyard.some((id: number) => after.objects[id]?.name === 'Predictive Preparations')).toBe(true);
});
