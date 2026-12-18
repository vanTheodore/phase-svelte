import { describe, expect, it } from 'vitest';
import type { GameState, WaitingFor } from '../../../../client/src/adapter/types';
import type { InteractionChoiceId, ViewerInteraction } from '../../../../client/src/adapter/generated/interaction';
import { mulliganBottomOffer, mulliganBottomSubmission } from './mulliganBottom';

const state = { players: [{ id: 0, hand: [11, 12, 13] }], objects: { 11: { display_visible_to_viewer: true }, 12: { display_visible_to_viewer: true }, 13: { display_visible_to_viewer: true } } } as unknown as GameState;
const prompt = (then: object = { type: 'Keep' }) => ({ type: 'MulliganDecision', data: { pending: [{ player: 0, mulligan_count: 1, phase: { type: 'BottomCards', count: 1, then } }], free_first_mulligan: false } }) as WaitingFor;
function viewer(ids = [11, 12, 13]) {
  return { canSubmit: true, authorizedSubmitters: [0], opportunities: [{ interactionId: 'turn-1', response: { type: 'schema', data: {
    spec: { type: 'select', data: { constraint: { type: 'count', data: { min: 1, max: 1 } }, confirm: 'explicit' } },
    candidates: ids.map(id => ({ id: `choice-${id}`, status: { type: 'available' }, surfaces: [{ type: 'object', data: { role: 'candidate', reference: `${id}` } }] })),
  } } }] } as unknown as ViewerInteraction;
}
const id = (value: string) => value as InteractionChoiceId;

describe('mulligan bottom binding', () => {
  it('submits issued choices for the exact count and rejects foreign or duplicate IDs', () => {
    const offer = mulliganBottomOffer(prompt(), viewer(), state, 0, 1, 2)!;
    expect(offer.cards.map(card => card.objectId)).toEqual([11, 12, 13]);
    expect(mulliganBottomSubmission(offer, [id('choice-12')])).toEqual({ interactionId: 'turn-1', response: { type: 'select', data: { choiceIds: ['choice-12'] } } });
    expect(mulliganBottomSubmission(offer, [id('12')])).toBeNull();
    expect(mulliganBottomSubmission(offer, [id('choice-11'), id('choice-11')])).toBeNull();
  });
  it('excludes the serum powder committed to the pending action', () => {
    const pending = prompt({ type: 'UseSerumPowder', object_id: 12 });
    expect(mulliganBottomOffer(pending, viewer([11, 13]), state, 0, 1, 2)?.cards.map(c => c.objectId)).toEqual([11, 13]);
    expect(mulliganBottomOffer(pending, viewer(), state, 0, 1, 2)).toBeNull();
  });
  it('supports opening hand obligations and refuses other seats, hidden cards, or stale bindings', () => {
    const opening = { type: 'OpeningHandBottomCards', data: { pending: [{ player: 0, count: 1 }], reason: { type: 'TinyLeadersMultiCommander' } } } as WaitingFor;
    const offer = mulliganBottomOffer(opening, viewer(), state, 0, 1, 2)!;
    expect(offer).not.toBeNull();
    expect(mulliganBottomOffer(opening, viewer(), state, 0, 1, 3)!.key).not.toBe(offer.key);
    expect(mulliganBottomOffer(opening, viewer(), state, 1, 1, 2)).toBeNull();
    const revoked = viewer(); revoked.authorizedSubmitters = [1];
    expect(mulliganBottomOffer(opening, revoked, state, 0, 1, 2)).toBeNull();
    const hidden = { ...state, objects: { ...state.objects, 12: { display_visible_to_viewer: false } } } as unknown as GameState;
    expect(mulliganBottomOffer(opening, viewer(), hidden, 0, 1, 2)).toBeNull();
  });
});
