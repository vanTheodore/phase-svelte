import { describe, expect, it, vi } from 'vitest';
vi.mock('../../../../client/src/hooks/useLifeBar.ts', () => ({ useLifeBarModel: () => ({ model: null }) }));
import { render } from 'svelte/server';
import { renderReferenceLifeBar } from '../../../../client/src/test/transmutationLifeBar';
import { lifeBarModel } from '../../../../client/src/viewmodel/lifeBar';
import LifeBarTrack from './LifeBarTrack.svelte';

describe('LifeBarTrack', () => {
  it('renders the original four layers from the shared engine projection', () => {
    const model = lifeBarModel({ magnitude: 'Finite', life: 30, projection: { tier: 'High', bar: { starting: 20, filled: 20, layer: 1, layer_filled: 10, surplus: 10 } } })!;
    for (const html of [renderReferenceLifeBar({ model }), render(LifeBarTrack, { props: { model } }).body]) {
      for (const part of ['life-bar-ghost', 'life-bar-now', 'life-bar-under', 'life-bar-over', 'bg-green-400']) expect(html).toContain(part);
      expect(html).toMatch(/width:\s*50%/);
      expect(html).toMatch(/width:\s*100%/);
    }
  });
});
