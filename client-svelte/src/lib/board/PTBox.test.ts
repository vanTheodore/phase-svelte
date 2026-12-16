import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { renderReferencePTBox } from '../../../../client/src/test/transmutationPTBox';
import { computePTDisplay } from '../../../../client/src/viewmodel/cardProps';
import type { GameObject } from '../../../../client/src/adapter/types';
import PTBox from './PTBox.svelte';

describe('PTBox port', () => {
  it('renders the same P/T, colors and attribution as React from the shared model', () => {
    const object = { power: 4, toughness: 5, base_power: 3, base_toughness: 4, damage_marked: 2 } as GameObject;
    const ptDisplay = computePTDisplay(object)!;
    const props = { ptDisplay, position: 'left' as const, basePower: 3, baseToughness: 4, ptSources: [{ sourceName: 'Anthem', deltaPower: 1, deltaToughness: 1 }] };
    const svelte = render(PTBox, { props }).body;
    const react = renderReferencePTBox(props);
    for (const markup of [react, svelte]) {
      expect(markup).toContain('left-0 rounded-tr');
      expect(markup).toContain('text-green-400');
      expect(markup).toContain('text-red-400');
      expect(markup).toContain('4/3 (base 3/4)');
      expect(markup).toContain('+1/+1 from Anthem');
    }
    expect(ptDisplay).toEqual({ power: 4, toughness: 3, powerColor: 'green', toughnessColor: 'red' });
  });
});
