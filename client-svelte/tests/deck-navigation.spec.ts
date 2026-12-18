import { expect, test } from '@playwright/test';

test('unsaved editor changes are protected from shell navigation', async ({ page }) => {
  await page.goto('/deck-builder');
  await page.getByLabel('Deck name').fill('Unsaved');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('navigation').first().getByRole('link', { name: 'Home', exact: true }).first().click();
  await expect(page).toHaveURL(/\/deck-builder/);
  await expect(page.getByLabel('Deck name')).toHaveValue('Unsaved');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('link', { name: '← My Decks' }).click();
  await expect(page).toHaveURL(/\/my-decks/);
});

test('browser back can be cancelled and a saved deck leaves without a prompt', async ({ page }) => {
  await page.goto('/my-decks');
  await page.getByRole('link', { name: 'Create deck' }).click();
  await expect(page).toHaveURL(/\/deck-builder/);
  await page.getByLabel('Deck name').fill('Saved deck');
  page.once('dialog', dialog => dialog.dismiss());
  await page.goBack();
  await expect(page).toHaveURL(/\/deck-builder/);
  await expect(page.getByLabel('Deck name')).toHaveValue('Saved deck');
  await page.getByRole('button', { name: 'Save deck' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  page.on('dialog', dialog => { throw new Error(`Unexpected dialog: ${dialog.message()}`); });
  await page.getByRole('link', { name: '← My Decks' }).click();
  await expect(page).toHaveURL(/\/my-decks/);
});
