<script lang="ts">
  import { untrack } from 'svelte';
  import type { GameState } from '../../../../client/src/adapter/types';
  import type { InteractionChoiceId } from '../../../../client/src/adapter/generated/interaction';
  import type { ScryOffer } from '../../../../client/src/viewmodel/scrySelection';
  import { canReorder, moveReorderItem } from '../../../../client/src/game/reorderCore';
  import CardImage from '../card/CardImage.svelte';
  import ChoiceOverlay from './ChoiceOverlay.svelte';
  import i18n from '../../../../client/src/i18n/core';
  let { offer, state: gameState, busy, language, onconfirm }: { offer: ScryOffer; state: GameState; busy: boolean; language: string; onconfirm: (offer: ScryOffer, kept: InteractionChoiceId[]) => void } = $props();
  let kept = $state(untrack(() => offer.cards.map(c => c.choiceId)));
  function text(key: string, args: Record<string, unknown> = {}) { language; return i18n.t(key, { ns: 'game', ...args }); }
  function toggle(id: InteractionChoiceId) {
    if (busy) return;
    if (kept.includes(id)) kept = kept.filter(item => item !== id);
    else kept = [...kept, id];
  }
  function move(index: number, destination: number) {
    if (!busy && canReorder(index, destination, kept.length)) kept = moveReorderItem(kept, index, destination);
  }
  let ordered = $derived([...kept.map(id => offer.cards.find(card => card.choiceId === id)!), ...offer.cards.filter(card => !kept.includes(card.choiceId))]);
</script>
<ChoiceOverlay title={text('cardChoice.scry.title')} subtitle={text('cardChoice.scry.subtitle', { count: offer.cards.length })}>
  <div class="flex min-h-0 gap-3 overflow-auto" data-scry-cards>
    {#each ordered as card (card.choiceId)}
      {@const index = kept.indexOf(card.choiceId)}
      <div class="w-36 shrink-0 rounded border border-slate-600 p-2">
        <CardImage object={gameState.objects[card.objectId]} size="small" className="w-full rounded" />
        <button type="button" data-scry-toggle aria-pressed={index < 0} class="mt-2 w-full rounded bg-emerald-800 px-2 py-1" disabled={busy} onclick={() => toggle(card.choiceId)}>{text(index < 0 ? 'cardChoice.badges.bottom' : 'cardChoice.badges.top')}</button>
        {#if index >= 0 && offer.cards.length > 1}
          <div class="mt-1 flex justify-between"><button type="button" aria-label={`Move ${gameState.objects[card.objectId].name} earlier`} disabled={busy || index === 0} onclick={() => move(index, index - 1)}>←</button><span>{index + 1}</span><button type="button" aria-label={`Move ${gameState.objects[card.objectId].name} later`} disabled={busy || index === kept.length - 1} onclick={() => move(index, index + 1)}>→</button></div>
        {/if}
      </div>
    {/each}
  </div>
  {#snippet footer()}<button type="button" data-scry-confirm class="self-end rounded bg-cyan-700 px-4 py-2 font-bold disabled:opacity-50" disabled={busy} onclick={() => onconfirm(offer, kept)}>{text('cardChoice.buttons.confirm')}</button>{/snippet}
</ChoiceOverlay>
