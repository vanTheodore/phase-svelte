<script lang="ts">
  import type { InteractionChoiceId, InteractionRelation } from '../../../../client/src/adapter/generated/interaction';
  import type { AttackSelectionOffer } from '../../../../client/src/viewmodel/attackSelection';
  import ChoiceOverlay from './ChoiceOverlay.svelte';
  let { offer, busy, onconfirm }: { offer: AttackSelectionOffer; busy: boolean; onconfirm: (offer: AttackSelectionOffer, relations: InteractionRelation[]) => void } = $props();
  let selected = $state<Record<string, string>>({});
  let relations = $derived(offer.attackers.flatMap(a => selected[a.id] ? [{ sourceId: a.id, targetId: selected[a.id] as InteractionChoiceId, group: null }] : []));
</script>
<ChoiceOverlay title="Declare attackers" subtitle="Choose a published attack target for each attacker, or leave it unassigned.">
  {#snippet children()}
    <div class="max-h-[55vh] space-y-3 overflow-y-auto" data-attack-selection>
      {#each offer.attackers as attacker (attacker.id)}
        <label class="grid gap-1 rounded border border-slate-700 p-2" data-attacker={attacker.objectId}>
          <span>{attacker.name} #{attacker.objectId}</span>
          <select aria-label={`Attack target for ${attacker.name} #${attacker.objectId}`} class="rounded bg-slate-800 p-2" bind:value={selected[attacker.id]} disabled={busy}>
            <option value="">Not attacking</option>
            {#each attacker.targets as target (target.id)}<option value={target.id}>{target.label}</option>{/each}
          </select>
        </label>
      {/each}
    </div>
    {#if offer.allowsGroups}<p class="text-amber-200">Banding is not available in this view.</p>{/if}
  {/snippet}
  {#snippet footer()}
    <div class="flex justify-end gap-2"><button type="button" class="rounded border border-slate-500 px-4 py-2" disabled={busy} onclick={() => selected = {}}>Clear</button><button type="button" data-confirm-attack class="rounded bg-cyan-700 px-4 py-2 disabled:opacity-50" disabled={busy} onclick={() => onconfirm(offer, relations)}>Confirm attackers ({relations.length})</button></div>
  {/snippet}
</ChoiceOverlay>
