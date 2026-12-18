import type { InteractionChoiceId, InteractionId, ViewerInteraction } from '../adapter/generated/interaction';
import type { GameState, TargetRef, WaitingFor } from '../adapter/types';

/** A binding to the engine-authored sequence. Neither target legality nor
 * target identity is derived by the UI; the prompt and schema must agree. */
export interface TargetSelectionOffer {
  key: string;
  interactionId: InteractionId;
  min: number;
  max: number;
  candidates: { id: InteractionChoiceId; ref: TargetRef; label: string }[];
  slot: number | null;
  slotCount: number | null;
  canCancel: boolean;
}

function targetKey(ref: TargetRef): string {
  return 'Object' in ref ? `object:${ref.Object}` : `player:${ref.Player}`;
}

export function targetSelectionOffer(waiting: WaitingFor | null, viewer: ViewerInteraction | null, state: GameState | null, generation: number, epoch: number, canCancel: boolean): TargetSelectionOffer | null {
  if (!viewer?.canSubmit || !state || !waiting) return null;
  let targets: TargetRef[];
  let min: number;
  let max: number;
  let slot: number | null = null;
  let slotCount: number | null = null;
  switch (waiting.type) {
    case 'TargetSelection':
    case 'TriggerTargetSelection': {
      const current = waiting.data.selection.current_slot;
      const currentSlot = waiting.data.target_slots[current];
      if (!currentSlot) return null;
      targets = waiting.data.selection.current_legal_targets;
      min = currentSlot.optional ? 0 : 1;
      max = 1;
      slot = current + 1;
      slotCount = waiting.data.target_slots.length;
      break;
    }
    case 'MultiTargetSelection':
      targets = waiting.data.legal_targets.map(id => ({ Object: id }));
      min = waiting.data.min_targets;
      max = waiting.data.max_targets;
      break;
    default: return null;
  }
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || max < min) return null;
  const opportunities = viewer.opportunities.filter(o => o.response.type === 'schema' && o.response.data.spec.type === 'sequence');
  if (opportunities.length !== 1) return null;
  const opportunity = opportunities[0];
  if (opportunity.response.type !== 'schema' || opportunity.response.data.spec.type !== 'sequence') return null;
  const { candidates, spec } = opportunity.response.data;
  if (spec.data.min !== min || spec.data.max !== max || !spec.data.unique || spec.data.engineValidated || spec.data.escape !== null || spec.data.confirm !== 'explicit' || spec.data.includeAll !== (min === targets.length && max === targets.length)) return null;
  const expected = new Set(targets.map(targetKey));
  if (expected.size !== targets.length) return null;
  const byTarget = new Map<string, TargetSelectionOffer['candidates'][number]>();
  const choiceIds = new Set<InteractionChoiceId>();
  for (const candidate of candidates) {
    if (candidate.status.type !== 'available' || choiceIds.has(candidate.id)) return null;
    const surfaces = candidate.surfaces.filter(s => (s.type === 'object' || s.type === 'player') && s.data.role === 'candidate');
    if (surfaces.length !== 1) return null;
    const surface = surfaces[0];
    let ref: TargetRef;
    let label: string;
    if (surface.type === 'object') {
      const id = Number(surface.data.reference);
      const object = state.objects[id];
      if (!Number.isSafeInteger(id) || String(id) !== surface.data.reference || !object?.display_visible_to_viewer) return null;
      ref = { Object: id };
      label = `${object.name} #${id}`;
    } else if (surface.type === 'player') {
      if (!state.players.some(p => p.id === surface.data.seat)) return null;
      ref = { Player: surface.data.seat };
      label = `Player ${surface.data.seat + 1}`;
    } else return null;
    const key = targetKey(ref);
    if (!expected.has(key) || byTarget.has(key)) return null;
    choiceIds.add(candidate.id);
    byTarget.set(key, { id: candidate.id, ref, label });
  }
  if (byTarget.size !== expected.size) return null;
  const ordered = targets.map(target => byTarget.get(targetKey(target))!);
  return {
    key: JSON.stringify([generation, epoch, waiting, viewer.authorizedSubmitters, opportunity, canCancel]),
    interactionId: opportunity.interactionId, min, max, candidates: ordered, slot, slotCount, canCancel,
  };
}

export function targetSelectionSubmission(offer: TargetSelectionOffer, selected: InteractionChoiceId[]) {
  if (selected.length < offer.min || selected.length > offer.max || new Set(selected).size !== selected.length) return null;
  const allowed = new Set(offer.candidates.map(candidate => candidate.id));
  if (selected.some(id => !allowed.has(id))) return null;
  return { interactionId: offer.interactionId, response: { type: 'sequence' as const, data: { choiceIds: [...selected] } } };
}
