import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

function upstream(key: string) {
  const rows = readFileSync(new URL(`../../crates/engine/tests/fixtures/integration_cards/${key[0]}.jsonl`, import.meta.url), 'utf8').trim().split('\n').map(line => JSON.parse(line));
  const card = rows.find(row => row.key === key)?.card;
  if (!card || card.legalities?.standard !== 'legal') throw new Error(`Missing Standard fixture ${key}`);
  return card;
}
const forest = upstream('forest'), unsummon = upstream('unsummon');
const cards = { forest, unsummon };
// Small, test-only image-map-shaped records using the cards' upstream IDs and
// printed fields. They are presentation metadata, never fed to the engine.
const imageMap = Object.fromEntries([
  ['forest', { oracle_id: forest.scryfall_oracle_id, name: forest.name, mana_cost: '', cmc: 0, type_line: 'Basic Land — Forest', colors: [], color_identity: ['G'], keywords: [], face_names: ['Forest'], faces: [{}] }],
  ['unsummon', { oracle_id: unsummon.scryfall_oracle_id, name: unsummon.name, mana_cost: '{U}', cmc: 1, type_line: 'Instant', colors: ['U'], color_identity: ['U'], keywords: [], face_names: ['Unsummon'], faces: [{}] }],
]);

test('original-style search tiles edit the deck and statistics follow metadata and engine answers', async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await context.route('**/scryfall-data.json', route => route.fulfill({ json: imageMap }));
  await page.goto('/deck-builder?create=1');
  await page.getByLabel('Deck list to import').fill('3 Unsummon\n57 Forest');
  await page.getByRole('button', { name: 'Import into editor' }).click();
  await expect(page.locator('[data-cmc-bucket="0"]')).toHaveAttribute('data-count', '57');
  await expect(page.locator('[data-cmc-bucket="1"]')).toHaveAttribute('data-count', '3');
  await page.getByLabel('Search cards').fill('Unsummon');
  await page.getByLabel('Search legality').selectOption('Standard');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const tile = page.locator('[data-card-grid]').getByRole('button', { name: 'Add Unsummon' });
  await expect(tile).toBeEnabled({ timeout: 60_000 });
  await expect(tile.getByText('Legal', { exact: true })).toBeVisible();
  await tile.click();
  await expect(page.locator('[data-cmc-bucket="1"]')).toHaveAttribute('data-count', '4');
  await expect(tile).toBeDisabled({ timeout: 60_000 });
  await expect(page.getByText('4 × Unsummon')).toBeVisible();
  await page.getByRole('button', { name: 'Check deck' }).click();
  await expect(page.locator('[data-color-distribution]')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('[data-color-distribution]')).toContainText('U');
  await page.getByRole('button', { name: 'Remove one Unsummon from main' }).click();
  await expect(page.locator('[data-color-distribution]')).toHaveCount(0);
  await expect(page.locator('[data-cmc-bucket="1"]')).toHaveAttribute('data-count', '3');
});

test('missing local metadata does not produce a misleading partial mana curve', async ({ page, context }) => {
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await context.route('**/scryfall-data.json', route => route.fulfill({ status: 404, body: '' }));
  await page.goto('/deck-builder?create=1');
  await page.getByLabel('Deck list to import').fill('4 Unsummon');
  await page.getByRole('button', { name: 'Import into editor' }).click();
  await expect(page.getByText('Mana curve unavailable: card metadata is missing from the local catalog.')).toBeVisible();
  await expect(page.locator('[data-mana-curve]')).toHaveCount(0);
});
