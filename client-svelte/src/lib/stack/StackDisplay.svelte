<script lang="ts">
  import type { GameState } from '../../../../client/src/adapter/types';
  import { getStackCardSize } from '../../../../client/src/components/board/boardSizing';
  import { STACK_STAGGER_X_PX, stackFanStepPx } from '../../../../client/src/components/stack/stackLayout';
  import { screenScale } from '../../../../client/src/utils/screenScale';
  import { useAnimationStore } from '../../../../client/src/stores/animationStoreCore';
  import { preferencesStore } from '../../../../client/src/stores/preferencesStoreCore';
  import { toReadable } from '../zustand-readable';
  import CardImage from '../card/CardImage.svelte';
  import CardBackFallback from '../card/CardBackFallback.svelte';
  import RichLabel from '../mana/RichLabel.svelte';
  const animation = toReadable(useAnimationStore);
  const preferences = toReadable(preferencesStore);
  let { state: gameState, oninspect = () => {} }: { state: GameState; oninspect?: (id: number | null) => void } = $props();
  let width = $state(1280), height = $state(720);
  let inspected = $state<number | null>(null);
  let count = $derived(gameState.stack.length);
  let scale = $derived((width < 640 ? 0.58 : width < 1024 ? 0.72 : width < 1440 ? 0.86 : 1) * (height < 820 ? 0.9 : 1) * ($preferences.flexLayout.scales?.stack ?? 1) * screenScale());
  let raw = $derived(getStackCardSize(count, scale));
  let card = $derived({ width: Math.max(112, raw.width), height: Math.max(156, raw.height) });
  let step = $derived(stackFanStepPx(card.height));
  let stagger = $derived(width < 768 ? 5 : STACK_STAGGER_X_PX);
  let paddingX = $derived(width < 768 ? 12 : 16);
  let paddingY = $derived(width < 768 ? 10 : 14);
  let panelWidth = $derived(Math.max(200, card.width + stagger * Math.max(0, count - 1) + 2 * paddingX + 2));
  let pileHeight = $derived(card.height + Math.max(0, count - 1) * step);
  let panelHeight = $derived(Math.min(pileHeight + 2 * paddingY + 46, Math.max(156, height - 24)));
  let right = $derived(width < 640 ? 12 : width < 1024 ? 28 : width < 1440 ? 56 : 112);
  let topFraction = $derived(width < 640 ? 0.38 : width < 1024 ? 0.43 : 0.5);
  let top = $derived(Math.max(12, Math.min(height - panelHeight - 12, height * topFraction - panelHeight / 2)));
  function inspect(id: number | null) { inspected = id; oninspect(id); }
  $effect(() => { if (inspected !== null && !gameState.stack.some(entry => entry.id === inspected)) inspect(null); });
</script>
<svelte:window bind:innerWidth={width} bind:innerHeight={height} />
{#if count}
<section aria-label="Stack" style={`position:absolute;z-index:30;right:${right}px;top:${top}px;width:${panelWidth}px;height:${panelHeight}px`} class="flex flex-col overflow-hidden rounded-[10px] border border-white/10 bg-[rgba(3,7,18,0.8)] shadow-[0_16px_36px_rgba(0,0,0,0.25)]">
  <header class="flex h-11 shrink-0 items-center gap-2 border-b border-white/10 px-3"><span class="text-[11px] font-semibold uppercase tracking-[0.24em] text-gray-400">Stack</span><span class="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">{count}</span></header>
  <div data-stack-pile-scroller class="min-h-0 flex-1 overflow-auto overscroll-contain">
    <ol style={`position:relative;width:${card.width + stagger * Math.max(0, count - 1)}px;height:${pileHeight}px;margin:${paddingY}px ${paddingX}px`}>
      {#each gameState.stack as entry, i (entry.id)}
        {@const detail = gameState.derived?.stack_entry_details?.[String(entry.id)]}
        {@const source = gameState.objects[entry.source_id]}
        {@const next = i === count - 1}
        <li data-stack-entry={entry.id} style={`position:absolute;left:${i * stagger}px;top:${i * step}px;width:${card.width}px;height:${card.height}px;z-index:${inspected === entry.id ? count + 1 : i};visibility:${$animation.flightVeiledObjectIds.has(entry.id) ? 'hidden' : 'visible'}`} onmouseenter={() => inspect(entry.id)} onmouseleave={() => inspect(null)} onfocusin={() => inspect(entry.id)} onfocusout={() => inspect(null)}>
          <div class="pointer-events-none absolute inset-0 overflow-hidden rounded-lg border border-slate-600 bg-slate-950 shadow-lg">
            {#if source}<CardImage object={source} className="h-full w-full" />{:else}<CardBackFallback className="h-full w-full" />{/if}
            <div class="absolute inset-x-1 top-1 truncate rounded bg-slate-950/80 px-1 text-xs font-bold text-white">{detail?.source_name ?? entry.kind.type}</div>
          </div>
          <button type="button" aria-label={`Inspect ${detail?.source_name ?? entry.kind.type}`} onclick={() => inspect(inspected === entry.id ? null : entry.id)} class="absolute left-2 top-7 max-w-[85%] truncate rounded-full border border-cyan-400/40 bg-cyan-950/95 px-2 py-0.5 text-[10px] font-bold text-cyan-100">{detail?.source_name ?? entry.kind.type}</button>
          {#if next}<span class="absolute -right-1 top-5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-black">Next</span>{/if}
          {#if detail?.targets?.length}<span class="absolute left-2 top-[50px] max-w-[85%] truncate rounded bg-slate-950/90 px-1 text-[10px] font-semibold text-cyan-100">→ {detail.targets.map(target => target.label).join(', ')}</span>{/if}
          {#if inspected === entry.id && detail?.ability_description}<div data-stack-callout class="pointer-events-none absolute inset-x-1 bottom-1 max-h-[55%] overflow-hidden rounded border border-slate-600 bg-slate-950/95 p-2 text-xs text-slate-200 shadow-xl"><RichLabel text={detail.ability_description} size="xs" /></div>{/if}
        </li>
      {/each}
    </ol>
  </div>
</section>
{/if}
