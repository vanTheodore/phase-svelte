import type { InteractionChoiceId, InteractionId, InteractionRelation, ViewerInteraction } from '../adapter/generated/interaction';
import type { GameState, ObjectId, WaitingFor } from '../adapter/types';
import type { BlockerAssignments } from '../stores/uiStoreCore';

/** Bind only an ungrouped, requirement-free blocker graph. Draft editing itself
 * stays in choiceDraftCore and uses the engine's published rooms. */
export interface BlockSelectionOffer {
  key: string;
  interactionId: InteractionId;
  max: number;
  blockers: { id: InteractionChoiceId; objectId: ObjectId; name: string; targets: { id: InteractionChoiceId; objectId: ObjectId; name: string }[] }[];
}
export function blockSelectionOffer(waiting: WaitingFor | null, viewer: ViewerInteraction | null, state: GameState | null, generation: number, epoch: number): BlockSelectionOffer | null {
  if (waiting?.type !== 'DeclareBlockers' || !viewer?.canSubmit || !state) return null;
  const data = waiting.data;
  if (Object.keys(data.block_requirements ?? {}).length || Object.keys(data.blocker_constraints ?? {}).length || Object.keys(data.must_be_blocked_targets ?? {}).length || !data.block_draft_rooms) return null;
  const matches = viewer.opportunities.filter(o => o.response.type === 'schema' && o.response.data.spec.type === 'relations');
  if (matches.length !== 1) return null;
  const opportunity = matches[0];
  if (opportunity.response.type !== 'schema' || opportunity.response.data.spec.type !== 'relations') return null;
  const { candidates, spec } = opportunity.response.data;
  const { edges, min, max, sourceConstraint, allowGroups, confirm } = spec.data;
  if (min !== 0 || confirm !== 'explicit' || sourceConstraint !== 'engineValidated' || allowGroups || !opportunity.surfaces.some(s => s.type === 'selection' && s.data.intent === 'block')) return null;
  const choices = new Map(candidates.map(c => [c.id, c]));
  if (choices.size !== candidates.length || candidates.some(c => c.status.type !== 'available')) return null;
  const seen = new Set<number>();
  const sources = new Set<InteractionChoiceId>();
  const usedTargets = new Set<InteractionChoiceId>();
  const blockers: BlockSelectionOffer['blockers'] = [];
  for (const edge of edges) {
    const source = choices.get(edge.sourceId);
    const surfaces = source?.surfaces.filter(s => s.type === 'object' && s.data.role === 'blocker');
    if (surfaces?.length !== 1 || surfaces[0].type !== 'object' || sources.has(edge.sourceId)) return null;
    const objectId = Number(surfaces[0].data.reference);
    if (!Number.isSafeInteger(objectId) || String(objectId) !== surfaces[0].data.reference || !data.valid_blocker_ids.includes(objectId) || seen.has(objectId) || !state.objects[objectId]?.display_visible_to_viewer || !Object.hasOwn(data.block_draft_rooms, objectId)) return null;
    seen.add(objectId); sources.add(edge.sourceId);
    const valid = data.valid_block_targets[objectId] ?? [];
    const targetObjects = new Set<number>();
    const targets: BlockSelectionOffer['blockers'][number]['targets'] = [];
    for (const id of edge.targetIds) {
      const candidate = choices.get(id);
      const target = candidate?.surfaces.filter(s => s.type === 'object' && s.data.role === 'blocked');
      if (target?.length !== 1 || target[0].type !== 'object') return null;
      const targetObject = Number(target[0].data.reference);
      if (!Number.isSafeInteger(targetObject) || String(targetObject) !== target[0].data.reference || !valid.includes(targetObject) || targetObjects.has(targetObject) || !state.objects[targetObject]?.display_visible_to_viewer) return null;
      targetObjects.add(targetObject); usedTargets.add(id);
      targets.push({ id, objectId: targetObject, name: state.objects[targetObject].name });
    }
    if (targetObjects.size !== valid.length) return null;
    blockers.push({ id: edge.sourceId, objectId, name: state.objects[objectId].name, targets });
  }
  if (seen.size !== data.valid_blocker_ids.length || max !== edges.reduce((sum, edge) => sum + edge.targetIds.length, 0) || candidates.some(c => !sources.has(c.id) && !usedTargets.has(c.id))) return null;
  return { key: JSON.stringify([generation, epoch, waiting, viewer.authorizedSubmitters, opportunity]), interactionId: opportunity.interactionId, max, blockers };
}

/** Materialize only IDs already published by the relation graph. */
export function blockSelectionSubmission(offer: BlockSelectionOffer, assignments: BlockerAssignments) {
  const relations: InteractionRelation[] = [];
  for (const [blockerId, targetIds] of assignments) {
    const blocker = offer.blockers.find(b => b.objectId === blockerId);
    if (!blocker) return null;
    for (const targetId of targetIds) {
      const target = blocker.targets.find(t => t.objectId === targetId);
      if (!target) return null;
      relations.push({ sourceId: blocker.id, targetId: target.id, group: null });
    }
  }
  if (relations.length > offer.max) return null;
  return { interactionId: offer.interactionId, response: { type: 'relations' as const, data: { relations } } };
}
