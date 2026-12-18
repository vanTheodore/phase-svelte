<script lang="ts">
  import { untrack } from 'svelte';
  import i18n from '../../../../client/src/i18n/core';
  import type { ChooseXOffer } from './chooseX';
  import { parseX } from './chooseX';
  import ChoiceOverlay from './ChoiceOverlay.svelte';
  let { offer, busy, language, onconfirm, oncancel }: { offer: ChooseXOffer; busy: boolean; language: string; onconfirm: (offer: ChooseXOffer, value: number) => void; oncancel: (offer: ChooseXOffer) => void } = $props();
  let raw = $state(untrack(() => String(offer.min)));
  let amount = $derived(parseX(raw, offer));
  function text(key: string, args: Record<string, unknown> = {}) { language; return i18n.t(key, { ns: 'game', ...args }); }
</script>
<ChoiceOverlay title={text('mana.chooseXTitle')} subtitle={offer.name ?? undefined}>
  <label class="grid gap-2">{text('mana.chooseXInputAria')} ({offer.min}–{offer.max})
    <input aria-label={text('mana.chooseXInputAria')} type="text" inputmode="numeric" bind:value={raw} disabled={busy} class="rounded border border-slate-500 bg-slate-900 p-2 text-white" />
  </label>
  {#snippet footer()}
    <div class="flex justify-end gap-2">
      {#if offer.canCancel}<button type="button" disabled={busy} onclick={() => oncancel(offer)} class="rounded border border-slate-500 px-4 py-2">{i18n.t('actions.cancel', { ns: 'common' })}</button>{/if}
      <button type="button" data-confirm-x disabled={busy || amount === null} onclick={() => { if (amount !== null) onconfirm(offer, amount); }} class="rounded bg-cyan-700 px-4 py-2 font-bold disabled:opacity-50">{amount === null ? text('mana.confirmAmount') : text('mana.confirmX', { value: amount })}</button>
    </div>
  {/snippet}
</ChoiceOverlay>
