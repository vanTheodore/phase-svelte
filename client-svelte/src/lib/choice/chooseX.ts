import type { GameState, WaitingFor } from '../../../../client/src/adapter/types';
import type { InteractionId, ViewerInteraction } from '../../../../client/src/adapter/generated/interaction';

export interface ChooseXOffer { key: string; interactionId: InteractionId; min: number; max: number; name: string | null; canCancel: boolean }

/** Only render an exact number schema issued to the caster for this prompt. */
export function chooseXOffer(waiting: WaitingFor | null, viewer: ViewerInteraction | null, state: GameState | null, seat: number, generation: number, epoch: number, canCancel: boolean): ChooseXOffer | null {
  if (waiting?.type !== 'ChooseXValue' || waiting.data.player !== seat || !viewer?.canSubmit || !viewer.authorizedSubmitters.includes(seat) || !state) return null;
  const min = waiting.data.min ?? 0, max = waiting.data.max;
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || min > max) return null;
  const matches = viewer.opportunities.filter(o => o.response.type === 'schema' && o.response.data.spec.type === 'number');
  if (matches.length !== 1) return null;
  const opportunity = matches[0];
  if (opportunity.response.type !== 'schema' || opportunity.response.data.spec.type !== 'number') return null;
  const spec = opportunity.response.data.spec.data;
  if (spec.confirm !== 'explicit' || spec.min !== min || spec.max !== max) return null;
  const object = state.objects[waiting.data.pending_cast.object_id];
  const name = object?.display_visible_to_viewer ? object.name : null;
  return { key: JSON.stringify([generation, epoch, waiting, viewer.authorizedSubmitters, opportunity, canCancel, name]), interactionId: opportunity.interactionId, min, max, name, canCancel };
}

export function parseX(raw: string, offer: ChooseXOffer): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= offer.min && value <= offer.max ? value : null;
}
export function chooseXSubmission(offer: ChooseXOffer, value: number) {
  if (!Number.isSafeInteger(value) || value < offer.min || value > offer.max) return null;
  return { interactionId: offer.interactionId, response: { type: 'number' as const, data: { value } } };
}
