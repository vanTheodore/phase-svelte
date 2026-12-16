import { expect, test } from '@playwright/test';

test('navigates and reloads a static SPA route', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Phase, in Svelte' })).toBeVisible();
  await page.getByRole('link', { name: 'View foundation status' }).click();
  await expect(page.getByRole('heading', { name: 'Foundation, not parity' })).toBeVisible();
  await page.getByRole('button', { name: 'Show notification' }).click();
  await expect(page.getByRole('status')).toContainText('A Phase notification from Svelte.');
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByRole('status')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Foundation, not parity' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to overview' }).click();
  await expect(page.getByRole('heading', { name: 'Phase, in Svelte' })).toBeVisible();
});
