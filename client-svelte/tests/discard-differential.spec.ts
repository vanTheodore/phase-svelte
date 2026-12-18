import { expect, test, type Browser, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
const cards = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));

type Snapshot = { state: any; legalResult: any };
async function instrument(page: Page, react: boolean) {
  await page.addInitScript(({ react }) => {
    const deck = { main_deck: Array(60).fill('Island'), sideboard: [], commander: [], planar_deck: [], scheme_deck: [], attraction_deck: [], contraption_deck: [], sticker_sheets: [], signature_spell: [], companion: [], printings: [] };
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', nativeEngineEnabled: false, animationSpeedMultiplier: 0, masterVolume: 0, sfxVolume: 0, musicVolume: 0, logPanelLastChoice: 'closed', priorityPassingMode: 'FullControl', cardPreviewMode: 'side', boardBackground: 'none' } }));
    if (react) sessionStorage.setItem('phase:draft-deck:discard-differential', JSON.stringify({ player: deck, opponent: deck, ai_decks: [], ai_difficulties: ['Medium'] }));
    (window as any).__snapshots = [];
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', ({ data }) => {
          const snapshot = data?.data?.pair?.snapshot ?? data?.data?.snapshot ?? data?.data;
          if (snapshot?.state && snapshot?.legalResult) (window as any).__snapshots.push(snapshot);
        });
      }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (react && message?.type === 'initializeGame') message = { ...message, seed: 117 };
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions); else super.postMessage(message, transferOrOptions);
      }
    };
  }, { react });
}

function normalize(snapshot: Snapshot) {
  const s = snapshot.state.state ?? snapshot.state;
  return { turn: s.turn_number, phase: s.phase, active: s.active_player, players: s.players.map((p: any) => ({ id: p.id, life: p.life, hand: p.hand.map((id: number) => s.objects[id]?.name), library: p.library.length, graveyard: p.graveyard.map((id: number) => ({ id, name: s.objects[id]?.name })) })), battlefield: s.battlefield.map((id: number) => s.objects[id]?.name) };
}
async function play(browser: Browser, react: boolean) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await instrument(page, react);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await context.route('**/scryfall-data.json', route => route.fulfill({ json: {} }));
  await context.route('**/scryfall-sets.json', route => route.fulfill({ json: {} }));
  if (react) await page.goto('http://127.0.0.1:4181/game/discard-differential?mode=ai&difficulty=Medium&players=2&first=play');
  else {
    await page.goto('http://127.0.0.1:4180/game');
    await page.getByLabel('Opponent deck').fill('60 Island');
    await page.getByRole('button', { name: 'Start game' }).click();
  }
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 60_000 });
  const dialog = page.getByRole('dialog', { name: 'Discard', exact: true });
  const pass = react ? page.locator('button.corner-action-primary') : page.locator('[data-action-type=PassPriority]');
  for (let i = 0; i < 60 && !await dialog.isVisible(); i++) {
    await expect.poll(async () => await dialog.isVisible() || (await pass.isVisible() && await pass.isEnabled()), { timeout: 40_000 }).toBe(true);
    if (await dialog.isVisible()) break;
    const previous = await page.evaluate(() => { const x = (window as any).__snapshots.at(-1)?.state; const s = x?.state ?? x; return JSON.stringify([s?.turn_number, s?.phase, s?.active_player, s?.priority_player, s?.waiting_for]); });
    await pass.click({ timeout: 10_000 });
    await expect.poll(async () => await dialog.isVisible() || (await page.evaluate(() => { const x = (window as any).__snapshots.at(-1)?.state; const s = x?.state ?? x; return JSON.stringify([s?.turn_number, s?.phase, s?.active_player, s?.priority_player, s?.waiting_for]); })) !== previous, { timeout: 40_000 }).toBe(true);
  }
  await expect(dialog).toBeVisible({ timeout: 40_000 });
  const before = await page.evaluate(() => (window as any).__snapshots.findLast((p: Snapshot) => (p.state.state ?? p.state).waiting_for.type === 'DiscardToHandSize') as Snapshot);
  expect(before).toBeTruthy();
  if (react) await dialog.getByRole('button').filter({ has: page.getByRole('img', { name: 'Island' }) }).first().click();
  else await dialog.locator('[data-discard-card]').first().click();
  const confirm = dialog.getByRole('button', { name: /Discard \(1\/1\)/ });
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect.poll(() => page.evaluate(() => (window as any).__snapshots.some((p: Snapshot) => (p.state.state ?? p.state).players[0].graveyard.length === 1)), { timeout: 40_000 }).toBe(true);
  const after = await page.evaluate(() => (window as any).__snapshots.find((p: Snapshot) => (p.state.state ?? p.state).players[0].graveyard.length === 1) as Snapshot);
  await context.close();
  return { before: normalize(before), after: normalize(after) };
}

test('React and Svelte agree on a real cleanup discard under the same seed', async ({ browser }) => {
  test.setTimeout(240_000);
  const svelte = await play(browser, false);
  const react = await play(browser, true);
  expect(react).toEqual(svelte);
});
