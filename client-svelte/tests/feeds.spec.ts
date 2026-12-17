import { expect, test } from '@playwright/test';

const feedUrl = 'https://feed.test/library.json';
const feed = (version: number) => ({ id: 'sample-feed', name: 'Sample feed', version, updated: `2026-12-${version.toString().padStart(2, '0')}`, decks: [{ name: 'Feed deck', colors: [], main: [{ name: 'Forest', count: version }], sideboard: [] }] });

test('explicit subscription, refresh and unsubscribe preserve user copies', async ({ page, context }) => {
  let version = 1, requests = 0;
  await context.route(feedUrl, route => { requests++; return route.fulfill({ json: feed(version) }); });
  await page.goto('/my-decks');
  await page.getByText('Manage Feeds', { exact: true }).click();
  expect(requests).toBe(0);
  await page.getByRole('textbox', { name: 'Add Custom Feed' }).fill(feedUrl);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Feed deck', exact: true })).toBeVisible();
  await expect(page.getByText(/Feed updates may replace this deck/)).toBeVisible();
  expect(requests).toBe(1);
  const tile = page.locator('li').filter({ has: page.getByRole('heading', { name: 'Feed deck', exact: true }) });
  await tile.getByRole('button', { name: 'Duplicate' }).click();
  await expect(page.getByRole('heading', { name: 'Feed deck copy', exact: true })).toBeVisible();
  version = 2;
  await page.getByRole('button', { name: 'Refresh: sample-feed' }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Feed deck')!).main[0].count)).toBe(2);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Feed deck copy')!).main[0].count)).toBe(1);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Unsubscribe: sample-feed' }).click();
  await expect(page.getByRole('heading', { name: 'Feed deck', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Feed deck copy', exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('phase-deck:Feed deck'))).toBeNull();
});

test('saved forced-offline preference gates feed network actions before routes mount', async ({ page, context }) => {
  let requests = 0;
  await context.route(feedUrl, route => { requests++; return route.fulfill({ json: feed(1) }); });
  await page.addInitScript(() => localStorage.setItem('phase-connectivity-v1', JSON.stringify({ state: { forcedOffline: true }, version: 1 })));
  await page.goto('/my-decks');
  await page.getByText('Manage Feeds', { exact: true }).click();
  await expect(page.getByText('Feed updates are unavailable while offline.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Add Custom Feed' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Subscribe: Starter Decks' })).toBeDisabled();
  expect(requests).toBe(0);
});
