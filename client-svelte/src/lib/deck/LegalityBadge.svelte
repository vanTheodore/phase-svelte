<script lang="ts">
  import type { GameFormat } from '../../../../client/src/adapter/types';
  import { scryfallLegalityKey } from '../../../../client/src/services/scryfall';
  import i18n from '../../../../client/src/i18n/core';
  let { legalities, format }: { legalities: Record<string, string>; format: GameFormat } = $props();
  let language = $state(i18n.language);
  $effect(() => { const changed = (v: string) => { language = v; }; i18n.on('languageChanged', changed); return () => i18n.off('languageChanged', changed); });
  let key = $derived(scryfallLegalityKey(format));
  let status = $derived(key ? (legalities[key] ?? 'not_legal').toLowerCase() : 'not_legal');
  const styles: Record<string, string> = { legal: 'bg-green-700/60 text-green-300', banned: 'bg-red-700/60 text-red-300', restricted: 'bg-yellow-700/60 text-yellow-300', not_legal: 'bg-gray-700/60 text-gray-400' };
  const labels: Record<string, string> = { legal: 'legality.legal', banned: 'legality.banned', restricted: 'legality.restricted', not_legal: 'legality.notLegal' };
  let label = $derived.by(() => { language; return i18n.t(labels[status] ?? labels.not_legal, { ns: 'deck-builder' }); });
</script>
{#if key}<span class={`inline-block rounded px-1.5 py-0.5 text-[9px] font-semibold leading-tight ${styles[status] ?? styles.not_legal}`}>{label}</span>{/if}
