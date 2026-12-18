import { expect, test } from '@playwright/test';

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`Phase shell navigation and shared assets at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const failedAssets: string[] = [];
    page.on('response', response => {
      if (response.status() >= 400 && /(?:wordmark|logo_only|\/icons\/sections\/)/.test(response.url())) failedAssets.push(response.url());
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Phase', exact: true })).toBeAttached();
    await expect(page.getByRole('heading', { name: 'Play vs AI' })).toBeVisible();
    const nav = page.getByRole('navigation', { name: 'Primary navigation' }).filter({ visible: true });
    await expect(nav).toBeVisible();
    await expect(nav.locator('a[aria-current=page]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('img[alt="phase.rs"]').first()).toHaveJSProperty('complete', true);
    await page.getByRole('link', { name: /Play vs AI/ }).click();
    await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
    expect(failedAssets).toEqual([]);
  });
}

test('shared persisted preference selects the original Spanish catalog', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'es' } })));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Jugar contra la IA' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
});

test('global notification expires using the original store deadline', async ({ page }) => {
  await page.clock.install();
  await page.goto('/foundation');
  await page.getByRole('button', { name: 'Show notification' }).click();
  await expect(page.getByRole('status')).toContainText('A Phase notification from Svelte.');
  await page.clock.fastForward(5001);
  await expect(page.getByRole('status')).toHaveCount(0);
});
