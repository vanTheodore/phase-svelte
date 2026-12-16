<script lang="ts">
  import type { InteractionChoiceId } from '../../../../client/src/adapter/generated/interaction';
  import type { TargetSelectionOffer } from '../../../../client/src/viewmodel/targetSelection';
  import ChoiceOverlay from './ChoiceOverlay.svelte';
  let { offer, busy, onconfirm, oncancel }: { offer: TargetSelectionOffer; busy: boolean; onconfirm: (offer: TargetSelectionOffer, ids: InteractionChoiceId[]) => void; oncancel: (offer: TargetSelectionOffer) => void } = $props();
  let selected = $state<InteractionChoiceId[]>([]);
  function toggle(id: InteractionChoiceId) {
    if (busy) return;
    if (selected.includes(id)) selected = selected.filter(item => item !== id);
    else if (offer.max === 1) selected = [id];
    else if (selected.length < offer.max) selected = [...selected, id];
  }
</script>
<ChoiceOverlay title="Choose targets" subtitle={offer.slotCount && offer.slotCount > 1 ? `Target ${offer.slot} of ${offer.slotCount}` : `Choose ${offer.min}–${offer.max} target(s) offered by the engine.`}>
  {#snippet children()}
    <div class="max-h-[55vh] space-y-2 overflow-y-auto" data-target-selection>
      {#each offer.candidates as candidate (candidate.id)}
        <button type="button" data-target-choice aria-pressed={selected.includes(candidate.id)} class={`block w-full rounded border p-3 text-left disabled:opacity-50 ${selected.includes(candidate.id) ? 'border-cyan-300 bg-cyan-800' : 'border-slate-600 bg-slate-900'}`} disabled={busy || (offer.max > 1 && selected.length >= offer.max && !selected.includes(candidate.id))} onclick={() => toggle(candidate.id)}>{candidate.label}</button>
      {/each}
    </div>
  {/snippet}
  {#snippet footer()}
    <div class="flex justify-end gap-2">
      {#if offer.canCancel}<button type="button" data-cancel-target class="rounded border border-slate-500 px-4 py-2" disabled={busy} onclick={() => oncancel(offer)}>Cancel cast</button>{/if}
      <button type="button" data-confirm-target class="rounded bg-cyan-700 px-4 py-2 disabled:opacity-50" disabled={busy || selected.length < offer.min || selected.length > offer.max} onclick={() => onconfirm(offer, selected)}>Confirm targets ({selected.length}/{offer.max})</button>
    </div>
  {/snippet}
</ChoiceOverlay>
