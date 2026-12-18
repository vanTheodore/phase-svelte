import type { InteractionChoiceId, InteractionId, ViewerInteraction } from '../adapter/generated/interaction';
import type { GameState, ObjectId, WaitingFor } from '../adapter/types';

/** A binding to issued choice identities, never inferred from object ids. */
export interface ExactCardSelectionOffer {
  key: string;
  interactionId: InteractionId;
  count: number;
  cards: { choiceId: InteractionChoiceId; objectId: ObjectId }[];
}
export type DiscardSelectionOffer = ExactCardSelectionOffer & { titleKey: 'title' | 'titleExact' | 'titleConnive' | 'titleWard' };

/**
 * Narrow reusable adapter for an explicit, exact-count select schema over visible
 * cards. The calling family must supply its original prompt's candidate list
 * and semantic owner; this does not establish that any other prompt is safe to
 * render. The engine remains the authority for every submission.
 */
export function bindExactCardSelection(
  viewer: ViewerInteraction | null,
  state: GameState | null,
  candidatesInPrompt: ObjectId[],
  count: number,
  semanticOwner: number,
  generation: number,
  commitEpoch: number,
): ExactCardSelectionOffer | null {
  if (!viewer?.canSubmit || !state) return null;
  const offers = viewer.opportunities.filter(o => o.response.type === 'schema' && o.response.data.spec.type === 'select');
  if (offers.length !== 1) return null;
  const opportunity = offers[0];
  if (opportunity.response.type !== 'schema' || opportunity.response.data.spec.type !== 'select') return null;
  const { spec, candidates } = opportunity.response.data;
  if (spec.data.constraint.type !== 'count' || spec.data.confirm !== 'explicit') return null;
  const { min, max } = spec.data.constraint.data;
  if (min !== count || max !== count) return null;
  const allowed = new Set(candidatesInPrompt);
  const cards: ExactCardSelectionOffer['cards'] = [];
  const ids = new Set<string>();
  const objects = new Set<number>();
  for (const candidate of candidates) {
    if (candidate.status.type !== 'available') return null;
    const surfaces = candidate.surfaces.filter(s => s.type === 'object' && s.data.role === 'candidate');
    if (surfaces.length !== 1 || surfaces[0].type !== 'object') return null;
    const ref = surfaces[0].data.reference;
    const objectId = Number(ref);
    if (!Number.isSafeInteger(objectId) || String(objectId) !== ref || !allowed.has(objectId)
      || !state.objects[objectId]?.display_visible_to_viewer || ids.has(candidate.id) || objects.has(objectId)) return null;
    ids.add(candidate.id); objects.add(objectId);
    cards.push({ choiceId: candidate.id, objectId });
  }
  if (cards.length !== allowed.size || allowed.size !== candidatesInPrompt.length || cards.length < min) return null;
  // React's DiscardModal presents the prompt's card order. Candidate order is
  // not the presentation order and choice IDs must travel with their objects.
  const byObject = new Map(cards.map(card => [card.objectId, card]));
  const ordered = candidatesInPrompt.map(id => byObject.get(id)!);
  return {
    key: JSON.stringify([generation, commitEpoch, opportunity.interactionId, viewer.authorizedSubmitters, semanticOwner, min, max, ordered]),
    interactionId: opportunity.interactionId,
    count: min,
    cards: ordered,
  };
}

export function discardSelectionOffer(
  waiting: WaitingFor | null,
  viewer: ViewerInteraction | null,
  state: GameState | null,
  generation: number,
  commitEpoch: number,
): DiscardSelectionOffer | null {
  if (!waiting) return null;
  let count: number;
  let titleKey: DiscardSelectionOffer['titleKey'];
  switch (waiting.type) {
    case 'DiscardToHandSize': count = waiting.data.count; titleKey = 'title'; break;
    case 'ConniveDiscard': count = waiting.data.count; titleKey = 'titleConnive'; break;
    case 'DiscardChoice':
      if (waiting.data.up_to || waiting.data.unless_filter) return null;
      count = waiting.data.count; titleKey = 'titleExact'; break;
    case 'WardDiscardChoice': count = 1; titleKey = 'titleWard'; break;
    default: return null;
  }
  const offer = bindExactCardSelection(viewer, state, waiting.data.cards, count, waiting.data.player, generation, commitEpoch);
  return offer ? { ...offer, key: JSON.stringify([waiting.type, offer.key]), titleKey } : null;
}

/** Ready only for a unique, exact subset of the still-bound candidate identities. */
export function discardSelectionSubmission(offer: ExactCardSelectionOffer, selected: InteractionChoiceId[]) {
  if (selected.length !== offer.count || new Set(selected).size !== selected.length) return null;
  const allowed = new Set(offer.cards.map(card => card.choiceId));
  if (selected.some(id => !allowed.has(id))) return null;
  // Svelte's $state arrays are proxies and cannot cross a Worker boundary.
  return { interactionId: offer.interactionId, response: { type: 'select' as const, data: { choiceIds: [...selected] } } };
}
