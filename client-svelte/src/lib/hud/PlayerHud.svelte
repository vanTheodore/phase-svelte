<script lang="ts">
  import type { GameState, Player } from '../../../../client/src/adapter/types';
  import { displayedLifeReadout, formatLifeReadout, lifeTierClass } from '../../../../client/src/hooks/displayedLifeCore';
  import { useAnimationStore } from '../../../../client/src/stores/animationStoreCore';
  import { useGameStore } from '../../../../client/src/stores/gameStoreCore';
  import { toReadable } from '../zustand-readable';
  const animation = toReadable(useAnimationStore);
  const gameStore = toReadable(useGameStore);
  import { lifeBarModel } from '../../../../client/src/viewmodel/lifeBar';
  import LifeBarTrack from '../controls/LifeBarTrack.svelte';
  import i18n from '../../../../client/src/i18n/core';
  let { state, player, language }: { state: GameState; player: Player; language: string } = $props();
  let life = $derived(displayedLifeReadout(state, player.id, $animation.displayedLife, $gameStore.engineCommitEpoch));
  let bar = $derived(lifeBarModel(life));
  let turn = $derived.by(() => { language; return i18n.t(state.waiting_for?.type === 'MulliganDecision' ? 'stateDisplay.turn.beforeGame' : state.active_player === 0 ? 'stateDisplay.turn.yours' : 'stateDisplay.turn.theirs', { ns: 'game' }); });
  let phase = $derived.by(() => { language; return i18n.t(state.waiting_for?.type === 'MulliganDecision' ? 'stateDisplay.status.openingHands' : `phaseShortName.${state.phase}`, { ns: 'game' }); });
</script>
<div data-player-hud={player.id} class={`flex min-w-0 items-center gap-2 rounded-lg border px-2 py-1 shadow-lg ${player.id === 0 ? 'border-cyan-600/70 bg-cyan-950/90' : 'border-white/10 bg-slate-950/90'}`}>
  <span aria-hidden="true" class={`grid h-9 w-9 shrink-0 place-items-center rounded border text-sm font-bold ${player.id === 0 ? 'border-cyan-400/60 bg-cyan-700/50 text-cyan-100' : 'border-rose-400/30 bg-rose-950/70 text-rose-200'}`}>{player.id === 0 ? 'Y' : 'O'}</span>
  <div class="min-w-0"><div class="truncate text-[9px] font-bold uppercase tracking-wide text-slate-200">{player.id === 0 ? turn : `Opponent ${player.id}`}</div><div class={`text-2xl font-bold leading-6 tabular-nums ${lifeTierClass(life)}`}>{player.has_no_life_total ? '—' : formatLifeReadout(life)}</div>{#if bar && !player.has_no_life_total}<LifeBarTrack model={bar} />{/if}</div>
  {#if player.id === 0}<span class="ml-1 rounded border border-cyan-600/50 bg-cyan-950 px-1 py-1 text-xs font-semibold text-cyan-100">{phase}</span>{/if}
</div>
