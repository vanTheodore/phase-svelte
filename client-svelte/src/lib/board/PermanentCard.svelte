<script lang="ts">
  import type { GameObject, ObjectCounterDisplay, Keyword } from '../../../../client/src/adapter/types';
  import { computePTDisplay, COUNTER_COLORS, formatCounterType } from '../../../../client/src/viewmodel/cardProps';
  import CardImage from '../card/CardImage.svelte';
  import PTBox from './PTBox.svelte';
  import { permanentTapAngle } from '../../../../client/src/components/board/tapGeometry';
  import { preferencesStore } from '../../../../client/src/stores/preferencesStoreCore';
  import { useAnimationStore } from '../../../../client/src/stores/animationStoreCore';
  import { toReadable } from '../zustand-readable';
  import KeywordStrip from './KeywordStrip.svelte';
  import UnimplementedMechanicsBadge from '../card/UnimplementedMechanicsBadge.svelte';
  let { object, counterDisplay, keywordBadges = [], oninspect }: { object: GameObject; counterDisplay?: ObjectCounterDisplay; keywordBadges?: Keyword[]; oninspect?: (object: GameObject) => void } = $props();
  const preferences = toReadable(preferencesStore);
  const animation = toReadable(useAnimationStore);
  let tapAngle = $derived(permanentTapAngle(false, $preferences.tapRotation));
  let visible = $derived(object.display_visible_to_viewer === true);
  let pt = $derived(visible ? computePTDisplay(object) : null);
  let counters = $derived(counterDisplay?.pills ?? []);
</script>
<button type="button" data-permanent-card={object.id} data-object-incarnation={object.incarnation ?? 0} data-object-id={object.id} data-controller={object.controller} aria-label={visible ? `Inspect ${object.name}` : 'Inspect hidden card'} onclick={() => oninspect?.(object)} class="relative inline-block shrink-0 select-none text-left focus-visible:outline-2 focus-visible:outline-cyan-300" style:transform={object.tapped ? `rotate(${tapAngle}deg)` : undefined} style:visibility={$animation.flightVeiledObjectIds.has(object.id) || $animation.veiledObjectIds.has(object.id) ? 'hidden' : undefined}>
  <CardImage {object} className="h-28 w-20 rounded-lg transition-transform duration-200" />
  {#if object.tapped && visible}<span aria-hidden="true" class="pointer-events-none absolute inset-0 z-20 rounded-lg bg-white/20"></span>{/if}
  {#if pt}<PTBox ptDisplay={pt} />{/if}
  {#if $preferences.showKeywordStrip}<KeywordStrip keywords={keywordBadges} baseKeywords={object.base_keywords ?? []} badgeSize="14px" maxVisible={4} />{/if}
  {#if visible}<UnimplementedMechanicsBadge mechanics={object.unimplemented_mechanics} />{/if}
  <span class="absolute left-0 top-0 z-20 flex flex-col gap-0.5">{#each counters as row (row.counter)}<span class={`flex items-center gap-0.5 rounded px-1 text-[10px] font-bold text-white ${COUNTER_COLORS[row.counter] ?? 'bg-purple-600'}`}>{formatCounterType(row.counter)} {row.magnitude === 'Unbounded' ? '∞' : `x${row.count}`}</span>{/each}</span>
</button>
