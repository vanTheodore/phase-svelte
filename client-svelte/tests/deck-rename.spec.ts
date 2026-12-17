import { expect, test } from '@playwright/test';

for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test(`rename a saved deck without overwriting another at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      const data = JSON.stringify({ main: [], sideboard: [], format: 'Standard' });
      localStorage.setItem('phase-deck:Original', data);
      localStorage.setItem('phase-deck:Other', data);
      localStorage.setItem('phase-active-deck', 'Original');
      localStorage.setItem('phase-deck-metadata', JSON.stringify({ Original: { addedAt: 1234, starred: true } }));
    });
    await page.goto('/deck-builder?deck=Original');
    const name = page.getByLabel('Deck name');
    await expect(name).toHaveValue('Original');
    await expect(name).toBeEnabled();
    await name.fill('Other');
    await page.getByRole('button', { name: 'Save deck' }).click();
    await expect(page.getByRole('alert')).toContainText('already exists');
    expect(await page.evaluate(() => localStorage.getItem('phase-active-deck'))).toBe('Original');
    await name.fill('Renamed');
    await page.getByRole('button', { name: 'Save deck' }).click();
    await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
    const stored = await page.evaluate(() => ({
      old: localStorage.getItem('phase-deck:Original'),
      renamed: localStorage.getItem('phase-deck:Renamed'),
      other: localStorage.getItem('phase-deck:Other'),
      active: localStorage.getItem('phase-active-deck'),
      metadata: JSON.parse(localStorage.getItem('phase-deck-metadata')!),
    }));
    expect(stored.old).toBeNull();
    expect(stored.renamed).not.toBeNull();
    expect(stored.other).not.toBeNull();
    expect(stored.active).toBe('Renamed');
    expect(stored.metadata.Original).toBeUndefined();
    expect(stored.metadata.Renamed).toMatchObject({ addedAt: 1234, starred: true });
    await page.getByRole('link', { name: '← My Decks' }).click();
    await expect(page.getByRole('heading', { name: 'Renamed', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Original', exact: true })).toHaveCount(0);
  });
}

test('refuses to rename a deck changed elsewhere after it was opened', async ({ page }) => {
  const initial = JSON.stringify({ main: [], sideboard: [], format: 'Standard' });
  const replacement = JSON.stringify({ main: [{ name: 'Forest', count: 1 }], sideboard: [], format: 'Standard' });
  await page.addInitScript((data) => {
    localStorage.setItem('phase-deck:Original', data);
    localStorage.setItem('phase-active-deck', 'Original');
  }, initial);
  await page.goto('/deck-builder?deck=Original');
  await expect(page.getByLabel('Deck name')).toHaveValue('Original');
  await page.evaluate((data) => localStorage.setItem('phase-deck:Original', data), replacement);
  await page.getByLabel('Deck name').fill('Renamed');
  await page.getByRole('button', { name: 'Save deck' }).click();
  await expect(page.getByRole('alert')).toContainText('Saved deck changed');
  expect(await page.evaluate(() => localStorage.getItem('phase-deck:Original'))).toBe(replacement);
  expect(await page.evaluate(() => localStorage.getItem('phase-deck:Renamed'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('phase-active-deck'))).toBe('Original');
});
