<script lang="ts">
  import type { GameState } from '../../../../client/src/adapter/types';
  import type { InteractionChoiceId } from '../../../../client/src/adapter/generated/interaction';
  import type { DiscardSelectionOffer } from '../../../../client/src/viewmodel/discardSelection';
  import CardImage from '../card/CardImage.svelte';
  import ChoiceOverlay from './ChoiceOverlay.svelte';
  import i18n from '../../../../client/src/i18n/core';
  let { offer, state: gameState, busy, language, onconfirm }: { offer: DiscardSelectionOffer; state: GameState; busy: boolean; language: string; onconfirm: (bound: DiscardSelectionOffer, ids: InteractionChoiceId[]) => void } = $props();
  let selected = $state<InteractionChoiceId[]>([]);
  function text(key: string, args: Record<string, unknown> = {}) { language; return i18n.t(key, { ns: 'game', ...args }); }
  function toggle(id: InteractionChoiceId) {
    if (busy) return;
    if (selected.includes(id)) selected = selected.filter(item => item !== id);
    else if (selected.length < offer.count) selected = [...selected, id];
  }
</script>
<ChoiceOverlay title={text(`cardChoice.discard.${offer.titleKey}`, { count: offer.count })} subtitle={text('cardChoice.discard.subtitleExact', { count: offer.count })}>
  <div class="grid min-h-0 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5 md:grid-cols-6" aria-label={text('cardChoice.discard.title')}>
    {#each offer.cards as card (card.choiceId)}
      <button type="button" data-discard-card aria-pressed={selected.includes(card.choiceId)} aria-label={gameState.objects[card.objectId].name} disabled={busy || (selected.length >= offer.count && !selected.includes(card.choiceId))} onclick={() => toggle(card.choiceId)} class={`rounded-lg border-2 p-1 disabled:opacity-60 ${selected.includes(card.choiceId) ? 'border-red-400 bg-red-900/60' : 'border-transparent hover:border-white/60'}`}>
        <CardImage object={gameState.objects[card.objectId]} size="small" className="w-full rounded" />
      </button>
    {/each}
  </div>
  {#snippet footer()}
    <button type="button" data-confirm-discard class="self-end rounded-lg bg-red-700 px-4 py-2 font-bold disabled:opacity-50" disabled={busy || selected.length !== offer.count} onclick={() => onconfirm(offer, selected)}>{text('cardChoice.buttons.discardCount', { selected: selected.length, count: offer.count })}</button>
  {/snippet}
</ChoiceOverlay>
