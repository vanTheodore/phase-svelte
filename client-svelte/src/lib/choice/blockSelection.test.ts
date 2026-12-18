import { describe, expect, it } from 'vitest';
import type { GameState, WaitingFor } from '../../../../client/src/adapter/types';
import type { InteractionChoiceId, ViewerInteraction } from '../../../../client/src/adapter/generated/interaction';
import { blockSelectionOffer, blockSelectionSubmission } from '../../../../client/src/viewmodel/blockSelection';
const waiting = { type: 'DeclareBlockers', data: { player: 0, valid_blocker_ids: [11], valid_block_targets: { 11: [12] }, block_draft_rooms: { 11: [1] } } } as WaitingFor;
const state = { objects: { 11: { name: 'Blocker', display_visible_to_viewer: true }, 12: { name: 'Attacker', display_visible_to_viewer: true } } } as unknown as GameState;
function viewer() { return { canSubmit: true, authorizedSubmitters: [0], opportunities: [{ interactionId: 'interaction', surfaces: [{ type: 'selection', data: { intent: 'block' } }], response: { type: 'schema', data: { spec: { type: 'relations', data: { edges: [{ sourceId: 'source', targetIds: ['target'] }], min: 0, max: 1, sourceConstraint: 'engineValidated', allowGroups: false, confirm: 'explicit' } }, candidates: [
  { id: 'source', status: { type: 'available' }, surfaces: [{ type: 'object', data: { role: 'blocker', reference: '11' } }] },
  { id: 'target', status: { type: 'available' }, surfaces: [{ type: 'object', data: { role: 'blocked', reference: '12' } }] },
] } } }] } as unknown as ViewerInteraction; }
const id = (s: string) => s as InteractionChoiceId;
describe('engine-bound blocker relations', () => {
  it('uses published opaque choices, including the empty declaration', () => {
    const offer = blockSelectionOffer(waiting, viewer(), state, 1, 2)!;
    expect(blockSelectionSubmission(offer, new Map())?.response.data.relations).toEqual([]);
    expect(blockSelectionSubmission(offer, new Map([[11, new Set([12])]]))?.response.data.relations).toEqual([{ sourceId: 'source', targetId: 'target', group: null }]);
    expect(blockSelectionSubmission(offer, new Map([[11, new Set([13])]]))).toBeNull();
    expect(blockSelectionSubmission(offer, new Map([[13, new Set([12])]]))).toBeNull();
  });
  it('fails closed for changed session, hidden targets, requirements and unknown choices', () => {
    const offer = blockSelectionOffer(waiting, viewer(), state, 1, 2)!;
    expect(blockSelectionOffer(waiting, viewer(), state, 1, 3)?.key).not.toBe(offer.key);
    const required = { type: 'DeclareBlockers', data: { ...(waiting as Extract<WaitingFor, { type: 'DeclareBlockers' }>).data, blocker_constraints: { 11: { kind: 'MustBlock', attackers: [12] } } } } as WaitingFor;
    expect(blockSelectionOffer(required, viewer(), state, 1, 2)).toBeNull();
    const hidden = { objects: { ...state.objects, 12: { name: 'hidden', display_visible_to_viewer: false } } } as unknown as GameState;
    expect(blockSelectionOffer(waiting, viewer(), hidden, 1, 2)).toBeNull();
    const wrong = viewer(); const response = wrong.opportunities[0].response;
    if (response.type !== 'schema' || response.data.spec.type !== 'relations') throw Error('fixture');
    response.data.spec.data.edges[0].targetIds = [id('missing')];
    expect(blockSelectionOffer(waiting, wrong, state, 1, 2)).toBeNull();
  });
});
