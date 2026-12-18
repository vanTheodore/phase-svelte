import { describe, expect, it } from 'vitest';
import type { GameState, WaitingFor } from '../../../../client/src/adapter/types';
import type { ViewerInteraction } from '../../../../client/src/adapter/generated/interaction';
import { chooseXOffer, chooseXSubmission, parseX } from './chooseX';
const waiting = { type: 'ChooseXValue', data: { player: 0, min: 1, max: 7, pending_cast: { object_id: 42 } } } as WaitingFor;
const state = { objects: { 42: { name: 'Spell', display_visible_to_viewer: true } } } as unknown as GameState;
function viewer() { return { canSubmit: true, authorizedSubmitters: [0], opportunities: [{ interactionId: 'x', response: { type: 'schema', data: { spec: { type: 'number', data: { min: 1, max: 7, confirm: 'explicit' } }, candidates: [] } } }] } as unknown as ViewerInteraction; }
const bind = (v = viewer(), epoch = 3) => chooseXOffer(waiting, v, state, 0, 1, epoch, true);
describe('bound X selection', () => {
  it('accepts only explicit integers in the issued range without clamping', () => {
    const offer = bind()!;
    expect(offer.name).toBe('Spell');
    expect(parseX('7', offer)).toBe(7);
    for (const input of ['', '-1', '0', '8', '1.5', '1e0', ' 1', '9007199254740992']) expect(parseX(input, offer)).toBeNull();
    expect(chooseXSubmission(offer, 3)).toEqual({ interactionId: 'x', response: { type: 'number', data: { value: 3 } } });
    expect(chooseXSubmission(offer, 8)).toBeNull();
  });
  it('refuses wrong authority and mismatched schemas and fences changed snapshots', () => {
    const v = viewer(); v.authorizedSubmitters = [1];
    expect(bind(v)).toBeNull();
    const changed = viewer(); const response = changed.opportunities[0].response;
    if (response.type !== 'schema' || response.data.spec.type !== 'number') throw Error('fixture');
    response.data.spec.data.max = 8;
    expect(bind(changed)).toBeNull();
    expect(bind(viewer(), 4)!.key).not.toBe(bind()!.key);
    const hidden = { objects: { 42: { name: 'Secret', display_visible_to_viewer: false } } } as unknown as GameState;
    expect(chooseXOffer(waiting, viewer(), hidden, 0, 1, 3, false)?.name).toBeNull();
  });
});
