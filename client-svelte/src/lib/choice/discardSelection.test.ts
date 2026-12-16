import { describe, expect, it } from 'vitest';
import type { GameState, WaitingFor } from '../../../../client/src/adapter/types';
import type { InteractionChoiceId, ViewerInteraction } from '../../../../client/src/adapter/generated/interaction';
import { discardSelectionOffer, discardSelectionSubmission } from '../../../../client/src/viewmodel/discardSelection';

const waiting = { type: 'DiscardToHandSize', data: { player: 0, count: 1, cards: [11, 12] } } as WaitingFor;
const state = { objects: { 11: { display_visible_to_viewer: true }, 12: { display_visible_to_viewer: true } } } as unknown as GameState;
function viewer() {
  return { canSubmit: true, authorizedSubmitters: [0], opportunities: [{ interactionId: 'session.interaction', response: { type: 'schema', data: {
    spec: { type: 'select', data: { constraint: { type: 'count', data: { min: 1, max: 1 } }, confirm: 'explicit' } },
    candidates: [11, 12].map(id => ({ id: `choice-${id}`, status: { type: 'available' }, surfaces: [{ type: 'object', data: { role: 'candidate', reference: `${id}` } }] })),
  } } }] } as unknown as ViewerInteraction;
}
const choice = (id: string) => id as InteractionChoiceId;

describe('engine-bound cleanup discard', () => {
  it('submits the opaque choice identity, not the object id', () => {
    const offer = discardSelectionOffer(waiting, viewer(), state, 3, 9)!;
    expect(discardSelectionSubmission(offer, [choice('choice-12')])).toEqual({ interactionId: 'session.interaction', response: { type: 'select', data: { choiceIds: ['choice-12'] } } });
    const proxied = new Proxy([choice('choice-11')], {});
    expect(structuredClone(discardSelectionSubmission(offer, proxied))).not.toBeNull();
    expect(discardSelectionSubmission(offer, [])).toBeNull();
    expect(discardSelectionSubmission(offer, [choice('12')])).toBeNull();
    expect(discardSelectionSubmission(offer, [choice('choice-11'), choice('choice-11')])).toBeNull();
  });
  it('invalidates staged selections when session, snapshot, interaction or authority changes', () => {
    const base = discardSelectionOffer(waiting, viewer(), state, 3, 9)!;
    expect(discardSelectionOffer(waiting, viewer(), state, 4, 9)!.key).not.toBe(base.key);
    expect(discardSelectionOffer(waiting, viewer(), state, 3, 10)!.key).not.toBe(base.key);
    const changed = viewer(); changed.opportunities[0].interactionId = 'other' as typeof changed.opportunities[0]['interactionId'];
    expect(discardSelectionOffer(waiting, changed, state, 3, 9)!.key).not.toBe(base.key);
    const revoked = viewer(); revoked.canSubmit = false;
    expect(discardSelectionOffer(waiting, revoked, state, 3, 9)).toBeNull();
    const authority = viewer(); authority.authorizedSubmitters = [1];
    expect(discardSelectionOffer(waiting, authority, state, 3, 9)!.key).not.toBe(base.key);
  });
  it('keeps the original prompt order without changing choice identities', () => {
    const reordered = { type: 'DiscardToHandSize', data: { player: 0, count: 1, cards: [12, 11] } } as WaitingFor;
    const offer = discardSelectionOffer(reordered, viewer(), state, 3, 9)!;
    expect(offer.cards).toEqual([{ objectId: 12, choiceId: 'choice-12' }, { objectId: 11, choiceId: 'choice-11' }]);
  });
  it('binds only the exact variants of the original discard family', () => {
    const common = { player: 0, count: 1, cards: [11, 12] };
    const bind = (prompt: unknown) => discardSelectionOffer(prompt as WaitingFor, viewer(), state, 3, 9);
    expect(bind({ type: 'ConniveDiscard', data: common })?.titleKey).toBe('titleConnive');
    expect(bind({ type: 'DiscardChoice', data: common })?.titleKey).toBe('titleExact');
    expect(bind({ type: 'WardDiscardChoice', data: common })?.titleKey).toBe('titleWard');
    expect(bind({ type: 'DiscardChoice', data: { ...common, up_to: true } })).toBeNull();
    expect(bind({ type: 'DiscardChoice', data: { ...common, unless_filter: { type: 'unknown' } } })).toBeNull();
  });
  it('fails closed for hidden objects, mismatched candidates and unsupported constraints', () => {
    const hidden = { objects: { ...state.objects, 12: { display_visible_to_viewer: false } } } as unknown as GameState;
    expect(discardSelectionOffer(waiting, viewer(), hidden, 3, 9)).toBeNull();
    const missing = viewer();
    const response = missing.opportunities[0].response;
    if (response.type !== 'schema') throw Error('fixture');
    response.data.candidates.pop();
    expect(discardSelectionOffer(waiting, missing, state, 3, 9)).toBeNull();
    const aggregate = viewer(); const schema = aggregate.opportunities[0].response;
    if (schema.type !== 'schema' || schema.data.spec.type !== 'select') throw Error('fixture');
    schema.data.spec.data.constraint = { type: 'engineValidatedCount', data: { min: 1, max: 1 } };
    expect(discardSelectionOffer(waiting, aggregate, state, 3, 9)).toBeNull();
  });
});
