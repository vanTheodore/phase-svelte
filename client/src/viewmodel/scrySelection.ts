import type { InteractionChoiceId, InteractionId, ViewerInteraction } from '../adapter/generated/interaction';
import type { GameState, ObjectId, WaitingFor } from '../adapter/types';

/** Binding for the original Scry select schema: selected IDs are the kept
 * cards in top order; omitted cards go to the bottom in prompt order. */
export interface ScryOffer {
  key: string;
  interactionId: InteractionId;
  cards: { choiceId: InteractionChoiceId; objectId: ObjectId }[];
}
export function scryOffer(waiting: WaitingFor | null, viewer: ViewerInteraction | null, state: GameState | null, generation: number, epoch: number): ScryOffer | null {
  if (waiting?.type !== 'ScryChoice' || !viewer?.canSubmit || !state) return null;
  const matches = viewer.opportunities.filter(o => o.response.type === 'schema' && o.response.data.spec.type === 'select');
  if (matches.length !== 1) return null;
  const opportunity = matches[0];
  if (opportunity.response.type !== 'schema' || opportunity.response.data.spec.type !== 'select') return null;
  const { spec, candidates } = opportunity.response.data;
  if (spec.data.confirm !== 'explicit' || spec.data.constraint.type !== 'count' || spec.data.constraint.data.min !== 0 || spec.data.constraint.data.max !== waiting.data.cards.length) return null;
  const expected = new Set(waiting.data.cards);
  if (expected.size !== waiting.data.cards.length) return null;
  const byObject = new Map<ObjectId, ScryOffer['cards'][number]>();
  const ids = new Set<InteractionChoiceId>();
  for (const candidate of candidates) {
    if (candidate.status.type !== 'available' || ids.has(candidate.id)) return null;
    const refs = candidate.surfaces.filter(s => s.type === 'object' && s.data.role === 'candidate');
    if (refs.length !== 1 || refs[0].type !== 'object') return null;
    const objectId = Number(refs[0].data.reference);
    if (!Number.isSafeInteger(objectId) || String(objectId) !== refs[0].data.reference || !expected.has(objectId) || byObject.has(objectId) || !state.objects[objectId]?.display_visible_to_viewer) return null;
    ids.add(candidate.id); byObject.set(objectId, { choiceId: candidate.id, objectId });
  }
  if (byObject.size !== expected.size) return null;
  const cards = waiting.data.cards.map(id => byObject.get(id)!);
  return { key: JSON.stringify([generation, epoch, waiting, viewer.authorizedSubmitters, opportunity]), interactionId: opportunity.interactionId, cards };
}
export function scrySubmission(offer: ScryOffer, kept: InteractionChoiceId[]) {
  const ids = new Set(offer.cards.map(c => c.choiceId));
  if (kept.length > ids.size || new Set(kept).size !== kept.length || kept.some(id => !ids.has(id))) return null;
  return { interactionId: offer.interactionId, response: { type: 'select' as const, data: { choiceIds: [...kept] } } };
}
