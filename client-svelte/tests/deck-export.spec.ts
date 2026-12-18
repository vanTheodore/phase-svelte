import { expect, test } from '@playwright/test';
import { detectAndParseDeck, exportDeck } from '../../client/src/services/deckParser';

const fixture = detectAndParseDeck('[Main]\n2 Island\n4 Forest\n[Sideboard]\n1 Unsummon');
for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`saved deck export uses original serializers at ${viewport.width}px`, async ({ page, context }) => {
    await page.setViewportSize(viewport);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.addInitScript((deck) => {
      localStorage.setItem('phase-preferences', JSON.stringify({ version: 41, state: { language: 'en' } }));
      localStorage.setItem('phase-deck:Fixture Deck', JSON.stringify(deck));
      localStorage.setItem('phase-active-deck', 'Fixture Deck');
    }, fixture);
    await page.goto('/');
    await page.getByRole('link', { name: /Decks —/ }).click();
    await expect(page.getByRole('heading', { name: 'Fixture Deck' })).toBeVisible();
    await expect(page.getByRole('status')).toContainText('Partial view');
    const trigger = page.getByRole('button', { name: 'Export deck' });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Export Deck' });
    const output = dialog.getByRole('textbox', { name: 'Export Deck' });
    await expect(output).toHaveValue(exportDeck(fixture, 'dck'));
    await dialog.getByRole('button', { name: 'Copy', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Copied!' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(exportDeck(fixture, 'dck'));
    const [dck] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Save to File' }).click()]);
    expect(dck.suggestedFilename()).toBe('deck.dck');
    let stream = await dck.createReadStream(); let content = ''; for await (const chunk of stream!) content += chunk;
    expect(content).toBe(exportDeck(fixture, 'dck'));
    await dialog.getByRole('button', { name: 'MTGA' }).click();
    await expect(dialog.getByRole('button', { name: 'Copy', exact: true })).toBeVisible();
    await expect(output).toHaveValue(exportDeck(fixture, 'mtga'));
    const [mtga] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Save to File' }).click()]);
    expect(mtga.suggestedFilename()).toBe('deck.txt');
    stream = await mtga.createReadStream(); content = ''; for await (const chunk of stream!) content += chunk;
    expect(content).toBe(exportDeck(fixture, 'mtga'));
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('phase-deck:Fixture Deck')!))).toEqual(fixture);
  });
}
