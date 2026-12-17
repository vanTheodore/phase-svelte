import type { GameState, WaitingFor } from '../../../../client/src/adapter/types';
import type { InteractionChoiceId, ViewerInteraction } from '../../../../client/src/adapter/generated/interaction';
import { bindExactCardSelection, discardSelectionSubmission, type ExactCardSelectionOffer } from '../../../../client/src/viewmodel/discardSelection';

/** Bind only the acting player's issued exact selection; never infer choices from the hand. */
export function mulliganBottomOffer(waiting: WaitingFor | null, viewer: ViewerInteraction | null, state: GameState | null, seat: number, generation: number, epoch: number): ExactCardSelectionOffer | null {
  if (!viewer?.canSubmit || !viewer.authorizedSubmitters.includes(seat) || !state) return null;
  const player = state.players.find(p => p.id === seat);
  if (!player) return null;
  let count: number;
  let candidates = player.hand;
  if (waiting?.type === 'MulliganDecision') {
    const entries = waiting.data.pending.filter(entry => entry.player === seat);
    if (entries.length !== 1 || entries[0].phase.type !== 'BottomCards') return null;
    const phase = entries[0].phase;
    count = phase.count;
    if (phase.then.type === 'UseSerumPowder') {
      const excluded = phase.then.object_id;
      if (!candidates.includes(excluded)) return null;
      candidates = candidates.filter(id => id !== excluded);
    }
  } else if (waiting?.type === 'OpeningHandBottomCards') {
    const entries = waiting.data.pending.filter(entry => entry.player === seat);
    if (entries.length !== 1) return null;
    count = entries[0].count;
  } else return null;
  if (!Number.isSafeInteger(count) || count < 0 || count > candidates.length) return null;
  const bound = bindExactCardSelection(viewer, state, candidates, count, seat, generation, epoch);
  return bound ? { ...bound, key: JSON.stringify([waiting, bound.key]) } : null;
}

export function mulliganBottomSubmission(offer: ExactCardSelectionOffer, selected: InteractionChoiceId[]) {
  return discardSelectionSubmission(offer, selected);
}
