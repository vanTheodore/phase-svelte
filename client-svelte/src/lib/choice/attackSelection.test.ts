import { describe, expect, it } from 'vitest';
import type { GameState, WaitingFor } from '../../../../client/src/adapter/types';
import type { InteractionChoiceId, ViewerInteraction } from '../../../../client/src/adapter/generated/interaction';
import { attackSelectionOffer, attackSelectionSubmission } from '../../../../client/src/viewmodel/attackSelection';

const waiting = { type: 'DeclareAttackers', data: { player: 0, valid_attacker_ids: [11], valid_attack_targets: [{ type: 'Player', data: 1 }] } } as WaitingFor;
const state = { players: [{ id: 0 }, { id: 1 }], objects: { 11: { name: 'Sailor', display_visible_to_viewer: true } } } as unknown as GameState;
function viewer() { return { canSubmit: true, authorizedSubmitters: [0], opportunities: [{ interactionId: 'interaction', surfaces: [{ type: 'selection', data: { intent: 'attack' } }], response: { type: 'schema', data: { spec: { type: 'relations', data: { edges: [{ sourceId: 'source', targetIds: ['target'] }], min: 0, max: 1, sourceConstraint: 'atMostOne', allowGroups: true, confirm: 'explicit' } }, candidates: [
  { id: 'source', status: { type: 'available' }, surfaces: [{ type: 'object', data: { role: 'attacker', reference: '11' } }] },
  { id: 'target', status: { type: 'available' }, surfaces: [{ type: 'player', data: { role: 'attackTarget', seat: 1 } }] },
] } } }] } as unknown as ViewerInteraction; }
const id = (s: string) => s as InteractionChoiceId;

describe('engine-bound attacker relations', () => {
  it('submits opaque identities, including an empty declaration, not object ids', () => {
    const offer = attackSelectionOffer(waiting, viewer(), state, 1, 2)!;
    expect(attackSelectionSubmission(offer, [])?.response.data.relations).toEqual([]);
    expect(attackSelectionSubmission(offer, [{ sourceId: id('source'), targetId: id('target'), group: null }])?.response.data.relations).toEqual([{ sourceId: 'source', targetId: 'target', group: null }]);
    expect(attackSelectionSubmission(offer, [{ sourceId: id('11'), targetId: id('target'), group: null }])).toBeNull();
    expect(attackSelectionSubmission(offer, [{ sourceId: id('source'), targetId: id('target'), group: 0 }])).toBeNull();
  });
  it('rejects stale identities and unknown, hidden or unsupported projections', () => {
    const first = attackSelectionOffer(waiting, viewer(), state, 1, 2)!;
    expect(attackSelectionOffer(waiting, viewer(), state, 1, 3)?.key).not.toBe(first.key);
    expect(attackSelectionOffer(waiting, viewer(), state, 2, 2)?.key).not.toBe(first.key);
    const revoked = viewer(); revoked.canSubmit = false;
    expect(attackSelectionOffer(waiting, revoked, state, 1, 2)).toBeNull();
    const hidden = { ...state, objects: { 11: { display_visible_to_viewer: false } } } as unknown as GameState;
    expect(attackSelectionOffer(waiting, viewer(), hidden, 1, 2)).toBeNull();
    const required = { type: 'DeclareAttackers', data: { ...(waiting as Extract<WaitingFor, {type: 'DeclareAttackers'}>).data, attacker_constraints: { 11: { kind: 'MustAttack', defenders: [] } } } } as WaitingFor;
    expect(attackSelectionOffer(required, viewer(), state, 1, 2)).toBeNull();
    const wrong = viewer(); const r = wrong.opportunities[0].response;
    if (r.type !== 'schema' || r.data.spec.type !== 'relations') throw Error('fixture');
    r.data.spec.data.edges[0].targetIds = [id('unknown')];
    expect(attackSelectionOffer(waiting, wrong, state, 1, 2)).toBeNull();
  });
});
