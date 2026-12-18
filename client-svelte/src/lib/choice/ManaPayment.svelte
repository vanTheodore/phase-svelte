<script lang="ts">
  import type { InteractionChoiceId } from '../../../../client/src/adapter/generated/interaction';
  import type { ManaPaymentOffer } from '../../../../client/src/viewmodel/manaPaymentSelection';
  import ChoiceOverlay from './ChoiceOverlay.svelte';
  let { offer, busy, onchoose }: { offer: ManaPaymentOffer; busy: boolean; onchoose: (offer: ManaPaymentOffer, id: InteractionChoiceId) => void } = $props();
</script>
<ChoiceOverlay title="Pay mana" subtitle="Choose a source offered by the engine, then confirm payment.">
  {#snippet children()}
    <div class="space-y-2 text-sm">
      {#if offer.cost}<p>Mana cost: {offer.cost.join(' ') || '0'}</p>{/if}
      {#if offer.remaining}<p>Remaining: {offer.remaining.join(' ') || '0'}</p>{/if}
      <p>Mana pool: {offer.pool.length ? offer.pool.join(', ') : 'empty'}</p>
      {#if offer.unsupported.length}<p role="status" class="text-amber-200">Some payment choices are not yet supported: {offer.unsupported.join(', ')}.</p>{/if}
      <div class="max-h-[45vh] space-y-2 overflow-y-auto">
        {#each offer.choices.filter(c => c.code !== 'passPriority' && c.code !== 'cancelCast') as choice (choice.id)}
          <button type="button" data-mana-choice={choice.code} class="block w-full rounded border border-slate-600 p-2 text-left disabled:opacity-50" disabled={busy} onclick={() => onchoose(offer, choice.id)}>{choice.label}</button>
        {/each}
      </div>
    </div>
  {/snippet}
  {#snippet footer()}
    <div class="flex justify-end gap-2">{#each offer.choices.filter(c => c.code === 'passPriority' || c.code === 'cancelCast') as choice (choice.id)}<button type="button" data-mana-choice={choice.code} class="rounded border border-cyan-600 px-4 py-2 disabled:opacity-50" disabled={busy} onclick={() => onchoose(offer, choice.id)}>{choice.label}</button>{/each}</div>
  {/snippet}
</ChoiceOverlay>
