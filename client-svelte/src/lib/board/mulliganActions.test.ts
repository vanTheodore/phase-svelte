import { describe, expect, it } from 'vitest';
import type { GameAction, WaitingFor } from '../../../../client/src/adapter/types';
import type { ViewerInteraction } from '../../../../client/src/adapter/generated/interaction';
import { visibleMulliganActions } from './mulliganActions';

// Shape observed in the genuine Worker snapshot: seat 0 declares while seat 1
// is bottoming. The flat result contained both Keep/Mulligan and SelectCards.
const actions: GameAction[] = [
  { type: 'MulliganDecision', data: { choice: { type: 'Keep' } } },
  { type: 'MulliganDecision', data: { choice: { type: 'Mulligan' } } },
  { type: 'SelectCards', data: { cards: [69] } },
];
function waiting(own: string, rival: string): WaitingFor {
  return { type: 'MulliganDecision', data: { free_first_mulligan: false, pending: [
    { player: 0, mulligan_count: 0, free_reveals_taken: 0, phase: own === 'Declare' ? { type: 'Declare' } : { type: 'BottomCards', count: 1, then: { type: 'Keep' } } },
    { player: 1, mulligan_count: 1, free_reveals_taken: 0, phase: rival === 'Declare' ? { type: 'Declare' } : { type: 'BottomCards', count: 1, then: { type: 'Keep' } } },
  ] } } as WaitingFor;
}
const viewer = { canSubmit: true, authorizedSubmitters: [0, 1], opportunities: [{ response: { type: 'exactChoices', data: { choices: [{ surfaces: [{ type: 'action', data: { code: 'mulliganDecision' } }] }] } } }] } as unknown as ViewerInteraction;

describe('simultaneous mulligan action rail', () => {
  it('does not mistake the rival bottoming for a local unported selection', () => {
    expect(visibleMulliganActions(actions, waiting('Declare', 'BottomCards'), viewer, 0)).toEqual(actions.slice(0, 2));
  });
  it('keeps a real local bottoming decision, including when both seats bottom', () => {
    expect(visibleMulliganActions(actions, waiting('BottomCards', 'BottomCards'), viewer, 0)).toEqual(actions);
    expect(visibleMulliganActions(actions, waiting('BottomCards', 'Declare'), viewer, 0)).toEqual(actions);
  });
  it('does not infer ownership when the viewer projection is missing or ambiguous', () => {
    expect(visibleMulliganActions(actions, waiting('Declare', 'BottomCards'), null, 0)).toEqual(actions);
    expect(visibleMulliganActions(actions, waiting('Declare', 'BottomCards'), { ...viewer, opportunities: [] }, 0)).toEqual(actions);
    expect(visibleMulliganActions(actions, waiting('Declare', 'BottomCards'), { ...viewer, opportunities: [{ response: { type: 'schema' } }] } as unknown as ViewerInteraction, 0)).toEqual(actions);
  });
});
