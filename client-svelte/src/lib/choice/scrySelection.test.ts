import { describe, expect, it } from 'vitest';
import type { GameState, WaitingFor } from '../../../../client/src/adapter/types';
import type { InteractionChoiceId, ViewerInteraction } from '../../../../client/src/adapter/generated/interaction';
import { scryOffer, scrySubmission } from '../../../../client/src/viewmodel/scrySelection';
import { canReorder, moveReorderItem } from '../../../../client/src/game/reorderCore';
const waiting = { type: 'ScryChoice', data: { player: 0, cards: [11, 12, 13] } } as WaitingFor;
const state = { objects: { 11: { display_visible_to_viewer: true }, 12: { display_visible_to_viewer: true }, 13: { display_visible_to_viewer: true } } } as unknown as GameState;
const id = (s: string) => s as InteractionChoiceId;
function viewer() { return { canSubmit: true, authorizedSubmitters: [0], opportunities: [{ interactionId: 'opaque', response: { type: 'schema', data: { spec: { type: 'select', data: { constraint: { type: 'count', data: { min: 0, max: 3 } }, confirm: 'explicit' } }, candidates: [13, 11, 12].map(n => ({ id: `c${n}`, status: { type: 'available' }, surfaces: [{ type: 'object', data: { role: 'candidate', reference: String(n) } }] })) } } }] } as unknown as ViewerInteraction; }
describe('scry offer', () => {
  it('preserves opaque choice binding and allows ordered subsets or none', () => {
    const offer = scryOffer(waiting, viewer(), state, 1, 2)!;
    expect(offer.cards.map(c => c.objectId)).toEqual([11, 12, 13]);
    expect(scrySubmission(offer, [id('c13'), id('c11')])).toEqual({ interactionId: 'opaque', response: { type: 'select', data: { choiceIds: ['c13', 'c11'] } } });
    expect(scrySubmission(offer, [])?.response.data.choiceIds).toEqual([]);
    expect(scrySubmission(offer, [id('c11'), id('c11')])).toBeNull();
    expect(scrySubmission(offer, [id('11')])).toBeNull();
    expect(structuredClone(scrySubmission(offer, new Proxy([id('c12')], {})))).toBeTruthy();
    expect(canReorder(0, 2, 3)).toBe(true);
    expect(moveReorderItem([11, 12, 13], 0, 2)).toEqual([12, 13, 11]);
    expect(canReorder(0, 3, 3)).toBe(false);
  });
  it('rejects hidden cards, unsafe schema and revoked or stale offers', () => {
    const a = scryOffer(waiting, viewer(), state, 1, 2)!;
    expect(scryOffer(waiting, viewer(), state, 1, 3)?.key).not.toBe(a.key);
    expect(scryOffer(waiting, viewer(), state, 2, 2)?.key).not.toBe(a.key);
    const v = viewer(); v.canSubmit = false; expect(scryOffer(waiting, v, state, 1, 2)).toBeNull();
    const hidden = { objects: { ...state.objects, 12: { display_visible_to_viewer: false } } } as unknown as GameState;
    expect(scryOffer(waiting, viewer(), hidden, 1, 2)).toBeNull();
    const unsupported = viewer(); const response = unsupported.opportunities[0].response;
    if (response.type !== 'schema' || response.data.spec.type !== 'select') throw Error('fixture');
    response.data.spec.data.confirm = 'immediate';
    expect(scryOffer(waiting, unsupported, state, 1, 2)).toBeNull();
  });
});
