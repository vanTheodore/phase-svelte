<script lang="ts">
  import type { GameState } from '../../../../client/src/adapter/types';
  import type { InteractionChoiceId } from '../../../../client/src/adapter/generated/interaction';
  import type { ExactCardSelectionOffer } from '../../../../client/src/viewmodel/discardSelection';
  import CardImage from '../card/CardImage.svelte';
  import ChoiceOverlay from './ChoiceOverlay.svelte';
  let { offer, state: gameState, busy, onconfirm }: { offer: ExactCardSelectionOffer; state: GameState; busy: boolean; onconfirm: (offer: ExactCardSelectionOffer, ids: InteractionChoiceId[]) => void } = $props();
  let selected = $state<InteractionChoiceId[]>([]);
  function toggle(id: InteractionChoiceId) {
    if (busy) return;
    if (selected.includes(id)) selected = selected.filter(item => item !== id);
    else if (selected.length < offer.count) selected = [...selected, id];
  }
</script>
<ChoiceOverlay title="Put cards on the bottom" subtitle={`Choose ${offer.count} cards in the order they should be put on the bottom of your library.`}>
  <div class="grid min-h-0 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5 md:grid-cols-6" aria-label="Cards in your hand">
    {#each offer.cards as card (card.choiceId)}
      {@const index = selected.indexOf(card.choiceId)}
      <button type="button" data-bottom-card aria-pressed={index >= 0} aria-label={`${gameState.objects[card.objectId].name}${index >= 0 ? `, selection ${index + 1}` : ''}`} disabled={busy || (selected.length >= offer.count && index < 0)} onclick={() => toggle(card.choiceId)} class={`rounded-lg border-2 p-1 disabled:opacity-60 ${index >= 0 ? 'border-cyan-400 bg-cyan-900/60' : 'border-transparent hover:border-white/60'}`}>
        <CardImage object={gameState.objects[card.objectId]} size="small" className="w-full rounded" />
        {#if index >= 0}<span class="block">{index + 1}</span>{/if}
      </button>
    {/each}
  </div>
  {#snippet footer()}<button type="button" data-confirm-bottom class="self-end rounded-lg bg-cyan-700 px-4 py-2 font-bold disabled:opacity-50" disabled={busy || selected.length !== offer.count} onclick={() => onconfirm(offer, selected)}>Confirm ({selected.length}/{offer.count})</button>{/snippet}
</ChoiceOverlay>
