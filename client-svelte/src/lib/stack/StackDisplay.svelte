<script lang="ts">
  import type { GameState } from '../../../../client/src/adapter/types';
  import RichLabel from '../mana/RichLabel.svelte';
  import { useAnimationStore } from '../../../../client/src/stores/animationStoreCore';
  import { toReadable } from '../zustand-readable';
  const animation = toReadable(useAnimationStore);
  let { state }: { state: GameState } = $props();
</script>
{#if state.stack.length}
<section aria-label="Stack" data-stack-pile-scroller class="relative flex max-h-64 flex-col overflow-auto rounded-[10px] border border-white/10 bg-[rgba(3,7,18,0.55)] shadow-[0_16px_36px_rgba(0,0,0,0.25)] backdrop-blur-sm">
  <header class="flex shrink-0 items-center justify-between border-b border-white/10 px-3 py-2"><span class="text-[11px] font-semibold uppercase tracking-[0.24em] text-gray-400">Stack</span><span class="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">{state.stack.length}</span></header>
  <ol class="space-y-1 p-2">{#each [...state.stack].reverse() as entry (entry.id)}{@const detail = state.derived?.stack_entry_details?.[String(entry.id)]}<li data-stack-entry={entry.id} style:visibility={$animation.flightVeiledObjectIds.has(entry.id) ? 'hidden' : undefined} class="rounded-md border border-white/10 bg-slate-950/80 px-3 py-2"><strong class="text-sm text-slate-100">{detail?.source_name ?? entry.kind.type}</strong>{#if detail?.kind_label}<span class="ml-2 text-xs text-cyan-200">{detail.kind_label}</span>{/if}{#if detail?.ability_description}<div class="text-xs text-slate-300"><RichLabel text={detail.ability_description} size="xs" /></div>{/if}{#if detail?.targets?.length}<p class="text-xs text-amber-200">{detail.targets.map(target => target.label).join(', ')}</p>{/if}</li>{/each}</ol>
</section>
{/if}
