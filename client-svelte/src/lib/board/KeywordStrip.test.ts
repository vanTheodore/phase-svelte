import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { renderReferenceKeywords, renderReferenceMechanics } from '../../../../client/src/test/transmutationBadges';
import KeywordStrip from './KeywordStrip.svelte';
import Mechanics from '../card/UnimplementedMechanicsBadge.svelte';
import type { Keyword } from '../../../../client/src/adapter/types';

describe('card badge contracts', () => {
  it('keeps the keyword overflow and geometry in both renderers', () => {
    const keywords: Keyword[] = [{ Splice: { subtype: 'Arcane', cost: { type: 'Cost', shards: ['Blue'], generic: 1 } } }, { Foretell: { type: 'SelfManaCost' } }];
    const props = { keywords, baseKeywords: [], badgeSize: '24px', maxVisible: 1 };
    for (const html of [renderReferenceKeywords(props), render(KeywordStrip, { props }).body]) {
      expect(html).toContain('data-keyword-badge');
      expect(html).toContain('+2');
      expect(html).toMatch(/font-size:\s*24px/);
    }
  });
  it('keeps the mechanics warning and empty case', () => {
    const props = { mechanics: ['cascade', 'storm'] };
    for (const html of [renderReferenceMechanics(props), render(Mechanics, { props }).body]) {
      expect(html).toContain('data-testid="unimplemented-mechanics-badge"');
      expect(html).toContain('cascade, storm');
    }
    expect(renderReferenceMechanics({})).toBe('');
    expect(render(Mechanics, { props: {} }).body).not.toContain('unimplemented-mechanics-badge');
  });
});
