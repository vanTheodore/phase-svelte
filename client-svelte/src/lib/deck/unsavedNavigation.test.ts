import { describe, expect, it } from 'vitest';
import { shouldConfirmNavigation } from './unsavedNavigation';

const editor = new URL('https://example.test/deck-builder?deck=One');
describe('unsaved deck navigation', () => {
  it('guards dirty internal navigation and query changes', () => {
    expect(shouldConfirmNavigation(true, false, editor, new URL('https://example.test/my-decks'))).toBe(true);
    expect(shouldConfirmNavigation(true, false, editor, new URL('https://example.test/deck-builder?deck=Two'))).toBe(true);
    expect(shouldConfirmNavigation(true, false, editor, undefined)).toBe(true);
  });
  it('leaves saved editors, document unloads, and fragment changes to their respective handlers', () => {
    expect(shouldConfirmNavigation(false, false, editor, new URL('https://example.test/my-decks'))).toBe(false);
    expect(shouldConfirmNavigation(true, true, editor, undefined)).toBe(false);
    expect(shouldConfirmNavigation(true, false, editor, new URL(`${editor.href}#section`))).toBe(false);
  });
});
