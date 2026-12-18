import { describe, expect, it } from 'vitest';
import type { GameState, WaitingFor } from '../../../../client/src/adapter/types';
import type { InteractionChoiceId, ViewerInteraction } from '../../../../client/src/adapter/generated/interaction';
import { targetSelectionOffer, targetSelectionSubmission } from '../../../../client/src/viewmodel/targetSelection';

const prompt = { type: 'TargetSelection', data: { player: 0, target_slots: [{ legal_targets: [{ Object: 11 }, { Player: 1 }] }], selection: { current_slot: 0, current_legal_targets: [{ Object: 11 }, { Player: 1 }] } } } as WaitingFor;
const state = { players: [{ id: 0 }, { id: 1 }], objects: { 11: { name: 'Sailor', display_visible_to_viewer: true } } } as unknown as GameState;
function viewer() { return { canSubmit: true, authorizedSubmitters: [0], opportunities: [{ interactionId: 'opaque-interaction', response: { type: 'schema', data: { spec: { type: 'sequence', data: { min: 1, max: 1, unique: true, includeAll: false, engineValidated: false, escape: null, confirm: 'explicit' } }, candidates: [
  { id: 'opaque-player', status: { type: 'available' }, surfaces: [{ type: 'player', data: { role: 'candidate', seat: 1 } }] },
  { id: 'opaque-object', status: { type: 'available' }, surfaces: [{ type: 'object', data: { role: 'candidate', reference: '11' } }] },
] } } }] } as unknown as ViewerInteraction; }
const id = (value: string) => value as InteractionChoiceId;

describe('target selection binding', () => {
  it('preserves prompt order and submits only opaque identities', () => {
    const offer = targetSelectionOffer(prompt, viewer(), state, 1, 2, true)!;
    expect(offer.candidates.map(c => c.id)).toEqual(['opaque-object', 'opaque-player']);
    expect(targetSelectionSubmission(offer, [id('opaque-object')])).toEqual({ interactionId: 'opaque-interaction', response: { type: 'sequence', data: { choiceIds: ['opaque-object'] } } });
    expect(targetSelectionSubmission(offer, [id('11')])).toBeNull();
    expect(targetSelectionSubmission(offer, [])).toBeNull();
    expect(targetSelectionSubmission(offer, [id('opaque-object'), id('opaque-object')])).toBeNull();
    expect(structuredClone(targetSelectionSubmission(offer, new Proxy([id('opaque-player')], {})))).toBeTruthy();
  });
  it('binds optional and multiple targets only when constraints agree', () => {
    const optional = structuredClone(prompt) as Extract<WaitingFor, {type: 'TargetSelection'}>;
    optional.data.target_slots[0].optional = true;
    const v = viewer(); const response = v.opportunities[0].response;
    if (response.type !== 'schema' || response.data.spec.type !== 'sequence') throw Error('fixture');
    response.data.spec.data.min = 0;
    const offer = targetSelectionOffer(optional, v, state, 1, 2, true)!;
    expect(targetSelectionSubmission(offer, [])?.response.data.choiceIds).toEqual([]);
    const multi = { type: 'MultiTargetSelection', data: { player: 0, legal_targets: [11], min_targets: 1, max_targets: 1 } } as WaitingFor;
    response.data.spec.data.min = 1; response.data.spec.data.includeAll = true; response.data.candidates = response.data.candidates.filter(c => c.id === id('opaque-object'));
    expect(targetSelectionOffer(multi, v, state, 1, 2, false)?.candidates).toHaveLength(1);
    response.data.spec.data.engineValidated = true;
    expect(targetSelectionOffer(multi, v, state, 1, 2, false)).toBeNull();
  });
  it('rejects changes of authority, session, snapshot, interaction and hidden targets', () => {
    const offer = targetSelectionOffer(prompt, viewer(), state, 1, 2, false)!;
    expect(targetSelectionOffer(prompt, viewer(), state, 2, 2, false)?.key).not.toBe(offer.key);
    expect(targetSelectionOffer(prompt, viewer(), state, 1, 3, false)?.key).not.toBe(offer.key);
    const changed = viewer(); changed.opportunities[0].interactionId = 'other' as typeof changed.opportunities[0]['interactionId'];
    expect(targetSelectionOffer(prompt, changed, state, 1, 2, false)?.key).not.toBe(offer.key);
    const revoked = viewer(); revoked.canSubmit = false;
    expect(targetSelectionOffer(prompt, revoked, state, 1, 2, false)).toBeNull();
    const hidden = { ...state, objects: { 11: { name: 'Sailor', display_visible_to_viewer: false } } } as unknown as GameState;
    expect(targetSelectionOffer(prompt, viewer(), hidden, 1, 2, false)).toBeNull();
    const missing = viewer(); const response = missing.opportunities[0].response;
    if (response.type !== 'schema') throw Error('fixture'); response.data.candidates.pop();
    expect(targetSelectionOffer(prompt, missing, state, 1, 2, false)).toBeNull();
  });
});
