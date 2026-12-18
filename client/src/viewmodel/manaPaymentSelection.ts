import type { InteractionChoiceId, InteractionId, ViewerInteraction } from '../adapter/generated/interaction';
import type { GameState, WaitingFor } from '../adapter/types';
import { manaCostToShards } from './costLabel';

/** Narrow binding for engine-issued simple mana-payment choices. It does not
 * infer mana eligibility or cost. Unsupported choices remain explicitly listed. */
export interface ManaPaymentOffer {
  key: string;
  interactionId: InteractionId;
  cost: string[] | null;
  remaining: string[] | null;
  pool: string[];
  choices: { id: InteractionChoiceId; code: string; label: string }[];
  unsupported: string[];
}

export function manaPaymentOffer(waiting: WaitingFor | null, viewer: ViewerInteraction | null, state: GameState | null, generation: number, epoch: number): ManaPaymentOffer | null {
  if (waiting?.type !== 'ManaPayment' || !viewer?.canSubmit || !state || waiting.data.convoke_mode) return null;
  const opportunities = viewer.opportunities.filter(o => o.response.type === 'exactChoices');
  if (opportunities.length !== 1) return null;
  const opportunity = opportunities[0];
  if (opportunity.response.type !== 'exactChoices') return null;
  const player = state.players.find(p => p.id === waiting.data.player);
  if (!player) return null;
  const choices: ManaPaymentOffer['choices'] = [];
  const unsupported = new Set<string>();
  const seen = new Set<InteractionChoiceId>();
  for (const choice of opportunity.response.data.choices) {
    if (seen.has(choice.id)) return null;
    seen.add(choice.id);
    const actions = choice.surfaces.filter(s => s.type === 'action');
    if (actions.length !== 1 || actions[0].type !== 'action' || choice.status.type !== 'available') return null;
    const code = actions[0].data.code;
    if (code === 'passPriority' || code === 'cancelCast') {
      choices.push({ id: choice.id, code, label: code === 'passPriority' ? 'Pay' : 'Cancel cast' });
      continue;
    }
    if (code === 'tapLandForMana' || code === 'activateManaSource' || code === 'untapLandForMana') {
      const sources = choice.surfaces.filter(s => s.type === 'object' && s.data.role === 'source');
      if (sources.length !== 1 || sources[0].type !== 'object') { unsupported.add(code); continue; }
      const objectId = Number(sources[0].data.reference);
      const object = state.objects[objectId];
      if (!Number.isSafeInteger(objectId) || String(objectId) !== sources[0].data.reference || !object?.display_visible_to_viewer) return null;
      const produced = choice.surfaces.filter(s => s.type === 'mana' && s.data.role === 'producedMana').flatMap(s => s.type === 'mana' ? s.data.symbols : []);
      if (code !== 'untapLandForMana' && produced.length === 0) { unsupported.add(code); continue; }
      choices.push({ id: choice.id, code, label: `${code === 'untapLandForMana' ? 'Undo' : code === 'activateManaSource' ? 'Activate' : 'Tap'} ${object.name} #${objectId}${produced.length ? ` — ${produced.join(', ')}` : ''}` });
      continue;
    }
    unsupported.add(code);
  }
  if (!choices.some(choice => choice.code === 'passPriority') || !choices.some(choice => choice.code === 'cancelCast')) return null;
  const cost = state.pending_cast?.cost ? manaCostToShards(state.pending_cast.cost) : null;
  const remaining = state.derived?.pending_payment_remaining ? manaCostToShards(state.derived.pending_payment_remaining) : null;
  const pool = player.mana_pool.mana.map(unit => `${unit.color} #${unit.pip_id}`);
  return { key: JSON.stringify([generation, epoch, waiting, viewer.authorizedSubmitters, opportunity, cost, remaining, pool]), interactionId: opportunity.interactionId, cost, remaining, pool, choices, unsupported: [...unsupported] };
}

export function manaPaymentSubmission(offer: ManaPaymentOffer, choiceId: InteractionChoiceId) {
  if (!offer.choices.some(choice => choice.id === choiceId)) return null;
  return { interactionId: offer.interactionId, response: { type: 'choose' as const, data: { choiceId } } };
}
