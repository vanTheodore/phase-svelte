import { describe, expect, it } from 'vitest';
import type { GameState, WaitingFor } from '../../../../client/src/adapter/types';
import type { InteractionChoiceId, ViewerInteraction } from '../../../../client/src/adapter/generated/interaction';
import { manaPaymentOffer, manaPaymentSubmission } from '../../../../client/src/viewmodel/manaPaymentSelection';
const waiting = { type: 'ManaPayment', data: { player: 0 } } as WaitingFor;
const state = { players: [{ id: 0, mana_pool: { mana: [] } }], objects: { 7: { name: 'Island', display_visible_to_viewer: true } }, pending_cast: { cost: { type: 'Cost', shards: ['Blue'], generic: 0 } } } as unknown as GameState;
function viewer() { return { canSubmit: true, authorizedSubmitters: [0], opportunities: [{ interactionId: 'payment', response: { type: 'exactChoices', data: { choices: [
  { id: 'tap', status: { type: 'available' }, surfaces: [{ type: 'action', data: { code: 'tapLandForMana' } }, { type: 'object', data: { role: 'source', reference: '7' } }, { type: 'mana', data: { role: 'producedMana', symbols: ['U'] } }] },
  { id: 'pay', status: { type: 'available' }, surfaces: [{ type: 'action', data: { code: 'passPriority' } }] },
  { id: 'cancel', status: { type: 'available' }, surfaces: [{ type: 'action', data: { code: 'cancelCast' } }] },
  { id: 'pin', status: { type: 'available' }, surfaces: [{ type: 'action', data: { code: 'spendPoolMana' } }] },
] } } }] } as unknown as ViewerInteraction; }
const id = (s: string) => s as InteractionChoiceId;
describe('simple manual mana offer', () => {
  it('uses engine-issued source and confirmation choices and marks unported choices', () => {
    const offer = manaPaymentOffer(waiting, viewer(), state, 1, 2)!;
    expect(offer.cost).toEqual(['U']);
    expect(offer.choices.find(c => c.id === id('tap'))?.label).toContain('Island #7');
    expect(offer.unsupported).toContain('spendPoolMana');
    expect(manaPaymentSubmission(offer, id('tap'))).toEqual({ interactionId: 'payment', response: { type: 'choose', data: { choiceId: 'tap' } } });
    expect(manaPaymentSubmission(offer, id('pin'))).toBeNull();
  });
  it('refuses hidden sources, unsupported convoke and changing authority', () => {
    const offer = manaPaymentOffer(waiting, viewer(), state, 1, 2)!;
    expect(manaPaymentOffer(waiting, viewer(), state, 1, 3)?.key).not.toBe(offer.key);
    expect(manaPaymentOffer(waiting, viewer(), state, 2, 2)?.key).not.toBe(offer.key);
    const revoked = viewer(); revoked.canSubmit = false;
    expect(manaPaymentOffer(waiting, revoked, state, 1, 2)).toBeNull();
    const hidden = { ...state, objects: { 7: { name: 'Island', display_visible_to_viewer: false } } } as unknown as GameState;
    expect(manaPaymentOffer(waiting, viewer(), hidden, 1, 2)).toBeNull();
    expect(manaPaymentOffer({ type: 'ManaPayment', data: { player: 0, convoke_mode: 'Convoke' } } as WaitingFor, viewer(), state, 1, 2)).toBeNull();
  });
});
