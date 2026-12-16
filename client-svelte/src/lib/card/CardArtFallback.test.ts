import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { renderReferenceCardFallback } from '../../../../client/src/test/transmutationCardFallback';
import CardArtFallback from './CardArtFallback.svelte';

describe('CardArtFallback port', () => {
  for (const variant of ['artCrop', 'fullCard', 'preview', 'peek'] as const) {
    it(`matches the React fallback content and layout for ${variant}`, () => {
      const props = { name: 'A & B', oracleText: 'Rules text without symbols.', className: 'card-class', variant };
      const reference = renderReferenceCardFallback(props);
      const actual = render(CardArtFallback, { props }).body;
      for (const markup of [reference, actual]) {
        expect(markup).toContain('data-testid="card-art-fallback"');
        expect(markup).toContain('aria-label="A &amp; B"');
        expect(markup).toContain('bg-gray-800 shadow-md overflow-hidden flex flex-col');
        expect(markup).toContain(variant === 'artCrop' ? 'p-1' : variant === 'fullCard' ? 'p-2' : 'p-4');
        if (variant === 'artCrop') expect(markup).not.toContain('Rules text without symbols.');
        else expect(markup).toContain('Rules text without symbols.');
      }
    });
  }
});
