import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const keys = ['island', 'forest', 'llanowar elves', 'opt'];
const cards = Object.fromEntries(keys.map(key => {
  const row = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8')
    .split('\n').filter(Boolean).map(line => JSON.parse(line)).find(entry => entry.key === key);
  if (!row || row.card.legalities?.standard !== 'legal') throw Error(`Missing fixture ${key}`);
  return [key, row.card];
}));

test('original audio theme loads after a gesture and the Director plays game SFX', async ({ page, context }) => {
  test.setTimeout(180_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  const decoded: string[] = [];
  page.on('console', message => { if (message.text().startsWith('[SFX] Loaded')) decoded.push(message.text()); });
  await page.addInitScript(() => {
    if (!localStorage.getItem('phase-preferences')) localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en', animationSpeedMultiplier: 1, masterVolume: 100, sfxVolume: 100, musicVolume: 0 } }));
    localStorage.setItem('phase-deck:Audio test', JSON.stringify({ main: [{ name: 'Island', count: 56 }, { name: 'Opt', count: 4 }], sideboard: [], format: 'Standard' }));
    localStorage.setItem('phase-active-deck', 'Audio test');
    (window as any).__audioStarts = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function(...args: Parameters<AudioBufferSourceNode['start']>) {
      (window as any).__audioStarts.push(this.context.state);
      return start.apply(this, args);
    };
  });
  await page.goto('/game');
  // The first user gesture unlocks the original audio manager and loads its
  // bundled Planeswalker SFX, not a test sound or a mocked AudioContext.
  await page.getByLabel('Game seed').click();
  await page.getByLabel('Opponent deck').fill('56 Forest\n4 Llanowar Elves');
  await page.getByLabel('Game seed').fill('117');
  await page.getByLabel('First player').selectOption('play');
  await expect.poll(() => decoded.some(line => line.includes('[LandPlayed]')), { timeout: 30_000 }).toBe(true);
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: 'Keep Hand', exact: true }).click({ timeout: 90_000 });
  const island = page.getByRole('region', { name: 'Your hand' }).locator('[data-hand-playable]').filter({ has: page.getByRole('img', { name: 'Island', exact: true }) }).first();
  await expect(island).toBeVisible({ timeout: 60_000 });
  const before = await page.evaluate(() => (window as any).__audioStarts.length);
  await island.click();
  await page.getByRole('dialog', { name: 'Card inspection' }).locator('[data-action-type=PlayLand]').click();
  await expect.poll(() => page.evaluate(() => (window as any).__audioStarts.length), { timeout: 60_000 }).toBeGreaterThan(before);
  expect(await page.evaluate(() => (window as any).__audioStarts)).toContain('running');
  await page.getByRole('button', { name: 'Mute', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Unmute', exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('phase-preferences')!).state.masterMuted)).toBe(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Unmute', exact: true })).toBeVisible();
});
