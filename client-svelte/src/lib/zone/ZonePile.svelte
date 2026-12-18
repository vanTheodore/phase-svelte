<script lang="ts">
  import type { GameState, PlayerId } from '../../../../client/src/adapter/types';
  import { getPlayerZoneIds } from '../../../../client/src/viewmodel/gameStateView';
  import CardBackFallback from '../card/CardBackFallback.svelte';
  import CardImage from '../card/CardImage.svelte';
  import { useAnimationStore } from '../../../../client/src/stores/animationStoreCore';
  import { toReadable } from '../zustand-readable';
  const animation = toReadable(useAnimationStore);
  let { state, playerId, zone, onview }: { state: GameState; playerId: PlayerId; zone: 'library' | 'graveyard' | 'exile'; onview: (zone: 'library' | 'graveyard' | 'exile', player: PlayerId) => void } = $props();
  let ids = $derived(getPlayerZoneIds(state, zone, playerId));
  let top = $derived.by(() => {
    if (zone !== 'graveyard') return undefined;
    const id = [...ids].reverse().find(id => !$animation.flightVeiledObjectIds.has(id));
    return id === undefined ? undefined : state.objects[id];
  });
  let name = $derived(zone === 'library' ? 'Library' : zone === 'graveyard' ? 'Graveyard' : 'Exile');
</script>
{#if zone === 'library' || ids.length}
<button type="button" title={`${name} (${ids.length})`} aria-label={`${name} (${ids.length})`} data-zone={zone} data-library-pile={zone === 'library' ? playerId : undefined} data-graveyard-pile={zone === 'graveyard' ? playerId : undefined} data-exile-pile={zone === 'exile' ? playerId : undefined} data-grouped-ids={zone === 'graveyard' ? ids.join(' ') : undefined} onclick={() => onview(zone, playerId)} class="touch-hit group relative h-20 w-14 shrink-0 cursor-pointer rounded-lg border border-gray-600 shadow-md focus-visible:outline-2 focus-visible:outline-cyan-300">
  {#if zone === 'library'}<CardBackFallback className="h-full w-full rounded-lg" />{:else if zone === 'graveyard' && top}<CardImage object={top} className="h-full w-full rounded-lg" />{:else}<span class="flex h-full w-full items-center justify-center rounded-lg bg-indigo-950 text-[10px] font-bold uppercase tracking-wider text-indigo-300">Exile</span>{/if}
  <span data-pile-count class="game-scaled-chrome absolute -bottom-1 -right-1 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-gray-900 text-[9px] font-bold text-gray-300 ring-1 ring-gray-600">{ids.length}</span>
</button>
{/if}
