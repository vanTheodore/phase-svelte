<script lang="ts">
  import type { GameObject, GameState, PlayerId } from '../../../../client/src/adapter/types';
  import { getPlayerZoneIds, isLibraryCardRevealedToViewer } from '../../../../client/src/viewmodel/gameStateView';
  import CardImage from '../card/CardImage.svelte';
  import { focusDialog } from '../dialog/focusDialog';
  let { state, playerId, zone, onclose, oninspect }: { state: GameState; playerId: PlayerId; zone: 'library' | 'graveyard' | 'exile'; onclose: () => void; oninspect: (object: GameObject) => void } = $props();
  let cards = $derived(getPlayerZoneIds(state, zone, playerId).map(id => state.objects[id]).filter((obj): obj is GameObject => !!obj && (zone !== 'library' || isLibraryCardRevealedToViewer(state, obj.id, 0))));
</script>
<div role="presentation" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onclick={onclose}>
  <div use:focusDialog role="dialog" tabindex="-1" aria-modal="true" aria-label={`${zone} viewer`} onkeydown={(event) => { if (event.key === 'Escape') onclose(); }} onclick={(event) => event.stopPropagation()} class="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-xl border border-white/15 bg-slate-950 p-4 text-white shadow-xl">
    <header class="mb-4 flex items-center justify-between"><h2 class="text-xl font-semibold capitalize">{zone}</h2><button type="button" onclick={onclose} class="rounded border border-slate-500 px-3 py-1">Close</button></header>
    {#if !cards.length}<p class="text-slate-400">No visible cards.</p>{/if}
    <div class="flex flex-wrap gap-3">{#each cards as object (object.id)}<button type="button" aria-label={object.display_visible_to_viewer ? `Inspect ${object.name}` : 'Inspect hidden card'} onclick={() => oninspect(object)}><CardImage {object} className="h-40 w-28 rounded-lg" /></button>{/each}</div>
  </div>
</div>
