import type { GameAction, WaitingFor } from '../../../../client/src/adapter/types';
import type { ViewerInteraction } from '../../../../client/src/adapter/generated/interaction';

/**
 * The local WASM result can enumerate both seats' flat actions during the
 * simultaneous mulligan. In particular, an opponent bottoming cards adds
 * SelectCards actions while our own issued opportunity is still a mulligan
 * declaration. Those selections are not ours to render or report as unported.
 * Keep all actions for our own bottoming and for ambiguous projections.
 */
export function visibleMulliganActions(actions: GameAction[], waiting: WaitingFor | null, viewer: ViewerInteraction | null, seat: number): GameAction[] {
  if (waiting?.type !== 'MulliganDecision' || !viewer?.canSubmit || !viewer.authorizedSubmitters.includes(seat)) return actions;
  const own = waiting.data.pending.find(entry => entry.player === seat);
  const rivalBottoming = waiting.data.pending.some(entry => entry.player !== seat && entry.phase.type === 'BottomCards');
  const declarationOnly = viewer.opportunities.length > 0 && viewer.opportunities.every(({ response }) =>
    response.type === 'exactChoices' && response.data.choices.length > 0 && response.data.choices.every(choice =>
      choice.surfaces.some(surface => surface.type === 'action' && surface.data.code === 'mulliganDecision')));
  if (own?.phase.type !== 'Declare' || !rivalBottoming || !declarationOnly) return actions;
  return actions.filter(action => action.type !== 'SelectCards');
}
