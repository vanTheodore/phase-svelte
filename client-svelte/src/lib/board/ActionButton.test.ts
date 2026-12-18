import { describe, expect, it, vi } from 'vitest';
import { render } from 'svelte/server';
import ActionButton from './ActionButton.svelte';
import type { GameAction } from '../../../../client/src/adapter/types';

describe('partial action rail', () => {
  it('marks unported decisions as pending without exposing payloads or dispatch buttons', () => {
    const actions: GameAction[] = [
      { type: 'PassPriority' },
      { type: 'SelectCards', data: { cards: [123456] } },
    ];
    const markup = render(ActionButton, { props: {
      actions, busy: false, label: (action: GameAction) => action.type === 'PassPriority' ? 'Pass' : null,
      act: vi.fn(), passTurn: vi.fn(), canPassTurn: false, stopPassing: vi.fn(), canStop: false,
      passText: 'Pass turn', stopText: 'Stop passing',
    } }).body;
    expect(markup).toContain('data-action-type="PassPriority"');
    expect(markup).toContain('data-pending-decision');
    expect(markup).not.toContain('SelectCards');
    expect(markup).not.toContain('123456');
  });
  it('also reports an unported schema when there are no flat actions', () => {
    const markup = render(ActionButton, { props: {
      actions: [], busy: false, label: () => null, pending: true,
      act: vi.fn(), passTurn: vi.fn(), canPassTurn: false, stopPassing: vi.fn(), canStop: false,
      passText: 'Pass turn', stopText: 'Stop passing',
    } }).body;
    expect(markup).toContain('data-pending-decision');
  });

});
