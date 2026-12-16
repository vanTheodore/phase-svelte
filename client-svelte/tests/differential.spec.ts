import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Original, intentionally small browser fixture. Not the generated catalog.
const cards: unknown = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));

type Snapshot = { state: Record<string, any>; legalResult: { actions: unknown[] } };
type Trace = { initializations: any[]; snapshots: Snapshot[]; results: unknown[]; mutations: Array<{ command: any; outcome: any; snapshot?: Snapshot }> };

async function instrument(page: Page, react: boolean): Promise<void> {
  await page.addInitScript(({ react }) => {
    const deck = {
      main_deck: Array(60).fill('Island'), sideboard: [], commander: [], planar_deck: [], scheme_deck: [],
      attraction_deck: [], contraption_deck: [], sticker_sheets: [], signature_spell: [], companion: [], printings: [],
    };
    localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: {
      language: 'en', nativeEngineEnabled: false, animationSpeedMultiplier: 0, masterVolume: 0, sfxVolume: 0,
      musicVolume: 0, priorityPassingMode: 'FullControl', cardPreviewMode: 'side', boardBackground: 'none',
    } }));
    if (react) sessionStorage.setItem('phase:draft-deck:transmutation-differential', JSON.stringify({
      player: deck, opponent: deck, ai_decks: [], ai_difficulties: ['Medium'],
    }));
    const trace: Trace = { initializations: [], snapshots: [], results: [], mutations: [] };
    (window as unknown as { __phaseTrace: Trace }).__phaseTrace = trace;
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      private readonly requests = new Map<number, { type: string; command?: unknown }>();
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', ({ data }) => {
          const operation = this.requests.get(data?.id);
          if (operation?.type === 'initializeGame' && data?.type === 'result') trace.results.push(data.data);
          if (operation?.type === 'mutateLocal' && data?.type === 'result') {
            const snapshot = data.data?.pair?.snapshot;
            trace.mutations.push({ command: operation.command, outcome: data.data?.outcome, snapshot });
            if (snapshot?.legalResult && snapshot?.state) trace.snapshots.push(snapshot);
          } else {
            const pair = data?.data?.snapshot ?? data?.data;
            if (pair?.legalResult && pair?.state) trace.snapshots.push(pair);
          }
        });
      }
      postMessage(message: any, transfer: Transferable[]): void;
      postMessage(message: any, options?: StructuredSerializeOptions): void;
      postMessage(message: any, transferOrOptions?: Transferable[] | StructuredSerializeOptions): void {
        if (message?.id && message?.type) this.requests.set(message.id, { type: message.type, command: message.request?.command });
        if (message?.type === 'initializeGame') {
          // React currently chooses a random seed. Test-only interception binds
          // its engine request to Svelte's explicit seed without patching React.
          message = { ...message, seed: 117 };
          trace.initializations.push(message);
        }
        if (Array.isArray(transferOrOptions)) super.postMessage(message, transferOrOptions);
        else super.postMessage(message, transferOrOptions);
      }
    };
  }, { react });
}

async function initialTrace(browser: Browser, react: boolean, testInfo: TestInfo): Promise<Trace> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await instrument(page, react);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await context.route('**/scryfall-data.json', route => route.fulfill({ json: {} }));
  await context.route('**/scryfall-sets.json', route => route.fulfill({ json: {} }));
  if (react) {
    await page.goto('http://127.0.0.1:4179/game/transmutation-differential?mode=ai&difficulty=Medium&players=2&first=play');
  } else {
    await page.goto('http://127.0.0.1:4178/game');
    await page.getByLabel('Opponent deck').fill('60 Island');
    await page.getByRole('button', { name: 'Start game' }).click();
  }
  await expect.poll(() => page.evaluate(() => (window as unknown as { __phaseTrace: Trace }).__phaseTrace?.snapshots.length ?? 0), { timeout: 90_000 }).toBeGreaterThan(0);
  const keep = react ? page.getByRole('button', { name: 'Keep Hand', exact: true }) : page.getByRole('button', { name: 'Mulligan: Keep', exact: true });
  await keep.click({ timeout: 60_000 });
  for (let step = 0; step < 12; step++) {
    await expect.poll(() => page.evaluate(() => {
      const snapshots = (window as unknown as { __phaseTrace: Trace }).__phaseTrace.snapshots;
      return snapshots.at(-1)?.legalResult.actions.some((action: any) => action.type === 'PassPriority' || action.type === 'PlayLand') ?? false;
    }), { timeout: 60_000 }).toBe(true);
    const last = await page.evaluate(() => (window as unknown as { __phaseTrace: Trace }).__phaseTrace.snapshots.at(-1)!);
    if (last.legalResult.actions.some((action: any) => action.type === 'PlayLand')) break;
    const previous = await page.evaluate(() => (window as unknown as { __phaseTrace: Trace }).__phaseTrace.snapshots.length);
    // React labels its primary pass with the engine's destination (e.g.
    // Main Phase 1), not a fixed "Pass Priority" string.
    const pass = react ? page.locator('button.corner-action-primary') : page.getByRole('button', { name: 'PassPriority', exact: true });
    await pass.click({ timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => (window as unknown as { __phaseTrace: Trace }).__phaseTrace.snapshots.length), { timeout: 30_000 }).toBeGreaterThan(previous);
  }
  if (react) {
    // The Worker reply precedes the React store commit and its render.
    await expect(page.getByRole('button', { name: 'Begin Combat', exact: true })).toBeVisible({ timeout: 30_000 });
    const objectId = await page.evaluate(() => {
      const trace = (window as unknown as { __phaseTrace: Trace }).__phaseTrace;
      const action = trace.snapshots.at(-1)?.legalResult.actions.find((entry: any) => entry.type === 'PlayLand') as { data: { object_id: number } };
      return action.data.object_id;
    });
    const point = await page.evaluate((id) => {
      const card = document.querySelector(`[data-hand-card][data-object-id="${id}"]`)!;
      const rect = card.getBoundingClientRect();
      for (let fy = 0.05; fy < 0.9; fy += 0.05) for (let fx = 0.1; fx < 0.9; fx += 0.05) {
        const x = rect.left + rect.width * fx, y = rect.top + rect.height * fy;
        if (x > 0 && y > 0 && x < innerWidth && y < innerHeight && document.elementFromPoint(x, y)?.closest('[data-hand-card]') === card) return { x, y };
      }
      return null;
    }, objectId);
    expect(point).not.toBeNull();
    await page.mouse.move(point!.x, point!.y);
    await page.mouse.down();
    await page.mouse.move(point!.x, Math.max(0, point!.y - 330), { steps: 12 });
    await page.mouse.up();
  } else await page.getByRole('button', { name: /PlayLand: Island/ }).first().click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __phaseTrace: Trace }).__phaseTrace.snapshots.some(snapshot => {
    const state = snapshot.state.state ?? snapshot.state;
    return state.battlefield?.some((id: string) => state.objects[id]?.controller === 0 && state.objects[id]?.name === 'Island');
  })), { timeout: 30_000 }).toBe(true);
  // Worker replies can precede the UI commit. Capture only after the land is
  // rendered in both clients, not merely after observing the engine snapshot.
  if (react) {
    const id = await page.evaluate(() => {
      const trace = (window as unknown as { __phaseTrace: Trace }).__phaseTrace;
      const pair = trace.snapshots.find(snapshot => {
        const state = snapshot.state.state ?? snapshot.state;
        return state.battlefield?.some((id: string) => state.objects[id]?.controller === 0 && state.objects[id]?.name === 'Island');
      })!;
      const state = pair.state.state ?? pair.state;
      return state.battlefield.find((id: string) => state.objects[id]?.controller === 0 && state.objects[id]?.name === 'Island');
    });
    await expect(page.getByTestId('player-area-0').locator(`[data-object-id="${id}"]`).first()).toBeVisible({ timeout: 30_000 });
  } else {
    await expect(page.getByRole('region', { name: 'Permanents' }).getByRole('button', { name: 'Inspect Island' }).first()).toBeVisible();
  }
  // Align the Svelte viewport with its board after the action auto-scrolls.
  // This is still not a pixel-parity assertion: the layouts differ substantially.
  if (!react) await page.getByRole('region', { name: 'Battlefield', exact: true }).evaluate(element => window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY));
  // A visual record for human review, not a pixel-parity assertion.
  const screenshotName = react ? 'react-land' : 'svelte-land';
  const screenshotPath = testInfo.outputPath(`${screenshotName}.png`);
  await page.screenshot({ path: screenshotPath });
  await testInfo.attach(screenshotName, { path: screenshotPath, contentType: 'image/png' });
  await page.setViewportSize({ width: 390, height: 844 });
  const mobilePath = testInfo.outputPath(`${screenshotName}-mobile.png`);
  await page.screenshot({ path: mobilePath });
  await testInfo.attach(`${screenshotName}-mobile`, { path: mobilePath, contentType: 'image/png' });
  const trace = await page.evaluate(() => (window as unknown as { __phaseTrace: Trace }).__phaseTrace);
  await context.close();
  return trace;
}

function normalized(snapshot: Snapshot) {
  const wrapped = snapshot.state as { state?: Record<string, any> };
  const state = wrapped.state ?? snapshot.state;
  return {
    turn: state.turn_number, phase: state.phase, active: state.active_player, priority: state.priority_player,
    waiting: state.waiting_for,
    players: state.players.map((player: any) => ({
      id: player.id, life: player.life, hand: player.hand.map((id: string) => state.objects[id]?.name),
      library: player.library.length, graveyard: player.graveyard.length,
    })),
    battlefield: state.battlefield.map((id: string) => state.objects[id]?.name),
    stack: state.stack,
    actions: snapshot.legalResult.actions,
  };
}

test('React and Svelte agree through mulligan, priority, and a land play for the same fixture and seed', async ({ browser }, testInfo) => {
  test.setTimeout(180_000);
  const svelte = await initialTrace(browser, false, testInfo);
  const react = await initialTrace(browser, true, testInfo);
  expect(svelte.initializations).toHaveLength(1);
  expect(react.initializations).toHaveLength(1);
  expect({ seed: react.initializations[0].seed, firstPlayer: react.initializations[0].firstPlayer,
    playerCount: react.initializations[0].playerCount, formatConfig: react.initializations[0].formatConfig,
    matchConfig: react.initializations[0].matchConfig }).toEqual({
    seed: svelte.initializations[0].seed, firstPlayer: svelte.initializations[0].firstPlayer,
    playerCount: svelte.initializations[0].playerCount, formatConfig: svelte.initializations[0].formatConfig,
    matchConfig: svelte.initializations[0].matchConfig,
  });
  expect(normalized(react.snapshots[0])).toEqual(normalized(svelte.snapshots[0]));
  expect(react.results[0]).toEqual(svelte.results[0]);
  const hasLand = (snapshot: Snapshot) => snapshot.legalResult.actions.some((action: any) => action.type === 'PlayLand');
  const reactMain = react.snapshots.find(hasLand);
  const svelteMain = svelte.snapshots.find(hasLand);
  expect(reactMain).toBeDefined();
  expect(svelteMain).toBeDefined();
  expect(normalized(reactMain!)).toEqual(normalized(svelteMain!));
  const hasHumanLand = (snapshot: Snapshot) => {
    const state = snapshot.state.state ?? snapshot.state;
    return state.battlefield?.some((id: string) => state.objects[id]?.controller === 0 && state.objects[id]?.name === 'Island');
  };
  const reactLand = react.snapshots.find(hasHumanLand);
  const svelteLand = svelte.snapshots.find(hasHumanLand);
  expect(reactLand).toBeDefined();
  expect(svelteLand).toBeDefined();
  expect(normalized(reactLand!)).toEqual(normalized(svelteLand!));
});
