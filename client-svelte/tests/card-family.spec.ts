import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
const cards = JSON.parse(readFileSync(new URL('../../client/e2e/auraCopyChoiceControl.cards.json', import.meta.url), 'utf8'));
const id = 'b2c6aa39-2d2a-459c-a555-fb48ba993373';
const island = { oracle_id: id, name: 'Island', mana_cost: '', cmc: 0, type_line: 'Basic Land — Island', face_names: ['island'], colors: [], color_identity: ['U'], keywords: [], faces: [{ normal: 'https://example.test/island.jpg' }] };

test('renders the original image lookup and inspects the same engine object', async ({ page, context }) => {
  test.setTimeout(90_000);
  await context.route('**/card-data.json', route => route.fulfill({ json: cards }));
  await context.route('**/scryfall-data.json', route => route.fulfill({ json: { island, [id]: island } }));
  await context.route('https://example.test/island.jpg', route => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="488" height="680"><rect width="488" height="680" fill="blue"/></svg>' }));
  await page.goto('/game');
  await page.getByLabel('Opponent deck').fill('60 Island');
  await page.getByRole('button', { name: 'Start game' }).click();
  const hand = page.getByRole('region', { name: 'Your hand' });
  const image = hand.getByRole('img', { name: 'Island' }).first();
  await expect(image).toHaveAttribute('src', 'https://example.test/island.jpg', { timeout: 45_000 });
  await hand.getByRole('button', { name: 'Inspect Island' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Card inspection' });
  await expect(dialog.getByRole('img', { name: 'Island' })).toHaveAttribute('src', 'https://example.test/island.jpg');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
  const self = page.getByTestId('player-area-0');
  await self.getByRole('button', { name: /^Library/ }).click();
  const library = page.getByRole('dialog', { name: 'library viewer' });
  await expect(library.getByText('No visible cards.')).toBeVisible();
  await expect(library.getByRole('img', { name: 'Island' })).toHaveCount(0);
  await library.getByRole('button', { name: 'Close' }).click();
});
