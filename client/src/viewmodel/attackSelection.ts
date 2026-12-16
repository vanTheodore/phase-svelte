import type { InteractionChoiceId, InteractionId, InteractionRelation, ViewerInteraction } from '../adapter/generated/interaction';
import type { GameState, ObjectId, WaitingFor } from '../adapter/types';
import { attackTargetsForAttacker } from '../utils/combat';

/** A deliberately narrow binding: ungrouped attacker relations only. The
 * engine's relation graph and the original per-attacker support map both have
 * to agree. It does not infer legality or reconstruct opaque choice IDs. */
export interface AttackSelectionOffer {
  key: string;
  interactionId: InteractionId;
  min: number;
  max: number;
  attackers: { id: InteractionChoiceId; objectId: ObjectId; name: string; targets: { id: InteractionChoiceId; label: string }[] }[];
  allowsGroups: boolean;
}

export function attackSelectionOffer(waiting: WaitingFor | null, viewer: ViewerInteraction | null, state: GameState | null, generation: number, epoch: number): AttackSelectionOffer | null {
  if (waiting?.type !== 'DeclareAttackers' || !viewer?.canSubmit || !state) return null;
  // Requirement presentation/editing is not ported yet; do not conceal it.
  if (Object.keys(waiting.data.attacker_constraints ?? {}).length) return null;
  const matches = viewer.opportunities.filter(o => o.response.type === 'schema' && o.response.data.spec.type === 'relations');
  if (matches.length !== 1) return null;
  const opportunity = matches[0];
  if (opportunity.response.type !== 'schema' || opportunity.response.data.spec.type !== 'relations') return null;
  const { candidates, spec } = opportunity.response.data;
  const { edges, min, max, sourceConstraint, allowGroups, confirm } = spec.data;
  if (confirm !== 'explicit' || sourceConstraint !== 'atMostOne' || min !== 0 || max !== waiting.data.valid_attacker_ids.length) return null;
  if (!opportunity.surfaces.some(s => s.type === 'selection' && s.data.intent === 'attack')) return null;
  const choices = new Map(candidates.map(c => [c.id, c]));
  if (choices.size !== candidates.length || candidates.some(c => c.status.type !== 'available')) return null;
  const attackers: AttackSelectionOffer['attackers'] = [];
  const seen = new Set<number>();
  const used = new Set<InteractionChoiceId>();
  for (const edge of edges) {
    const source = choices.get(edge.sourceId);
    const surface = source?.surfaces.filter(s => s.type === 'object' && s.data.role === 'attacker');
    if (surface?.length !== 1 || surface[0].type !== 'object' || used.has(edge.sourceId)) return null;
    const id = Number(surface[0].data.reference);
    if (!Number.isSafeInteger(id) || String(id) !== surface[0].data.reference || !waiting.data.valid_attacker_ids.includes(id) || seen.has(id) || !state.objects[id]?.display_visible_to_viewer) return null;
    seen.add(id); used.add(edge.sourceId);
    const valid = attackTargetsForAttacker(id, waiting.data.valid_attack_targets_by_attacker, waiting.data.valid_attack_targets ?? []);
    const targets: { id: InteractionChoiceId; label: string }[] = [];
    const seenTargetValues = new Set<string>();
    for (const targetId of edge.targetIds) {
      const candidate = choices.get(targetId);
      const surfaces = candidate?.surfaces.filter(s => (s.type === 'object' || s.type === 'player') && s.data.role === 'attackTarget');
      if (surfaces?.length !== 1 || targets.some(t => t.id === targetId)) return null;
      const target = surfaces[0];
      if (target.type === 'player') {
        if (!valid.some(v => v.type === 'Player' && v.data === target.data.seat) || !state.players.some(p => p.id === target.data.seat)) return null;
        const key = `Player-${target.data.seat}`;
        if (seenTargetValues.has(key)) return null;
        seenTargetValues.add(key);
        targets.push({ id: targetId, label: `Player ${target.data.seat + 1}` });
      } else if (target.type === 'object') {
        const objectId = Number(target.data.reference);
        if (!Number.isSafeInteger(objectId) || String(objectId) !== target.data.reference || !state.objects[objectId]?.display_visible_to_viewer || !valid.some(v => (v.type === 'Planeswalker' || v.type === 'Battle') && v.data === objectId)) return null;
        const offered = valid.filter(v => (v.type === 'Planeswalker' || v.type === 'Battle') && v.data === objectId);
        if (offered.length !== 1) return null;
        const key = `${offered[0].type}-${objectId}`;
        if (seenTargetValues.has(key)) return null;
        seenTargetValues.add(key);
        targets.push({ id: targetId, label: state.objects[objectId].name });
      } else return null;
    }
    if (seenTargetValues.size !== valid.length) return null;
    attackers.push({ id: edge.sourceId, objectId: id, name: state.objects[id].name, targets });
  }
  if (seen.size !== waiting.data.valid_attacker_ids.length) return null;
  // Reject unrecognised or unreachable candidates instead of silently omitting them.
  const targetIds = new Set(edges.flatMap(edge => edge.targetIds));
  if (candidates.some(c => !used.has(c.id) && !targetIds.has(c.id))) return null;
  return { key: JSON.stringify([generation, epoch, waiting, viewer.authorizedSubmitters, opportunity]), interactionId: opportunity.interactionId, min, max, attackers, allowsGroups: allowGroups };
}

export function attackSelectionSubmission(offer: AttackSelectionOffer, relations: InteractionRelation[]) {
  if (relations.length < offer.min || relations.length > offer.max) return null;
  const sources = new Set<InteractionChoiceId>();
  for (const relation of relations) {
    const attacker = offer.attackers.find(a => a.id === relation.sourceId);
    if (!attacker || sources.has(relation.sourceId) || relation.group !== null || !attacker.targets.some(t => t.id === relation.targetId)) return null;
    sources.add(relation.sourceId);
  }
  return { interactionId: offer.interactionId, response: { type: 'relations' as const, data: { relations: relations.map(r => ({ sourceId: r.sourceId, targetId: r.targetId, group: null })) } } };
}
