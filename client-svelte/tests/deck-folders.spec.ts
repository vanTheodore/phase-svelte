import { expect, test } from '@playwright/test';

const data = JSON.stringify({ main: [], sideboard: [], format: 'Standard' });
for (const width of [1280, 390]) {
  test(`organizes the same saved library at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript((deck) => {
      if (!localStorage.getItem('phase-deck:Blue')) localStorage.setItem('phase-deck:Blue', deck);
      if (!localStorage.getItem('phase-deck:Green')) localStorage.setItem('phase-deck:Green', deck);
    }, data);
    await page.goto('/my-decks');
    page.once('dialog', dialog => dialog.accept('Control'));
    await page.getByRole('button', { name: 'New folder' }).click();
    let folder = page.getByRole('region', { name: 'Control', exact: true });
    await expect(folder).toBeVisible();
    await page.getByRole('combobox', { name: 'Move to folder: Blue' }).selectOption({ label: 'Control' });
    await expect(folder.getByRole('heading', { name: 'Blue', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Star: Blue' }).click();
    await expect(page.getByRole('region', { name: 'Starred' }).getByRole('heading', { name: 'Blue' })).toBeVisible();
    await expect(folder.getByRole('heading', { name: 'Blue' })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('region', { name: 'Starred' }).getByRole('heading', { name: 'Blue' })).toBeVisible();
    await page.getByRole('button', { name: 'Unstar: Blue' }).click();
    await expect(folder.getByRole('heading', { name: 'Blue' })).toBeVisible();
    await folder.getByRole('button', { name: /Control ·/ }).click();
    await expect(folder.getByRole('heading', { name: 'Blue' })).toHaveCount(0);
    await page.reload();
    await expect(folder.getByRole('heading', { name: 'Blue' })).toHaveCount(0);
    await folder.getByRole('button', { name: /Control ·/ }).click();
    page.once('dialog', dialog => dialog.accept('Tempo'));
    await page.getByRole('button', { name: 'Rename: Control' }).click();
    folder = page.getByRole('region', { name: 'Tempo', exact: true });
    await expect(folder.getByRole('heading', { name: 'Blue' })).toBeVisible();
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Delete: Tempo' }).click();
    await expect(folder).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Unfiled' }).getByRole('heading', { name: 'Blue' })).toBeVisible();
    const stored = await page.evaluate(() => ({
      blue: localStorage.getItem('phase-deck:Blue'),
      green: localStorage.getItem('phase-deck:Green'),
      meta: JSON.parse(localStorage.getItem('phase-deck-metadata')!),
    }));
    expect(stored.blue).toBe(data); expect(stored.green).toBe(data);
    expect(stored.meta.Blue.folderId).toBeUndefined();
  });
}

test('a queued move refuses a deck replaced while it waits for the library lock', async ({ page }) => {
  await page.addInitScript((deck) => {
    localStorage.setItem('phase-deck:Blue', deck);
    localStorage.setItem('phase-deck-folders', JSON.stringify([{ id: 'folder-1', name: 'Control', order: 0 }]));
  }, data);
  await page.goto('/my-decks');
  await expect(page.getByRole('heading', { name: 'Blue', exact: true })).toBeVisible();
  await page.evaluate(async () => {
    await new Promise<void>(ready => {
      void navigator.locks.request('phase-saved-deck-library', async () => {
        await new Promise<void>(release => {
          (window as any).__releaseDeckLock = () => {
            localStorage.setItem('phase-deck:Blue', 'replacement');
            release();
          };
          ready();
        });
      });
    });
  });
  await page.getByRole('combobox', { name: 'Move to folder: Blue' }).selectOption({ label: 'Control' });
  await page.evaluate(() => (window as any).__releaseDeckLock());
  await expect(page.getByRole('alert')).toContainText('Saved deck changed');
  expect(await page.evaluate(() => localStorage.getItem('phase-deck:Blue'))).toBe('replacement');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck-metadata') || '{}').Blue?.folderId)).toBeUndefined();
});

test('refreshes organization after a profile replacement in the same tab', async ({ page }) => {
  await page.addInitScript((deck) => localStorage.setItem('phase-deck:Blue', deck), data);
  await page.goto('/my-decks');
  await expect(page.getByRole('region', { name: 'Unfiled' }).getByRole('heading', { name: 'Blue' })).toBeVisible();
  await page.evaluate(() => {
    localStorage.setItem('phase-deck-folders', JSON.stringify([{ id: 'new', name: 'Imported', order: 0 }]));
    localStorage.setItem('phase-deck-metadata', JSON.stringify({ Blue: { addedAt: 12, folderId: 'new' } }));
    window.dispatchEvent(new Event('phase:profile-replaced'));
  });
  await expect(page.getByRole('region', { name: 'Imported' }).getByRole('heading', { name: 'Blue' })).toBeVisible();
});
