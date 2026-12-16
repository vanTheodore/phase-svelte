<script lang="ts">
  import type { GameObject, GameState, ObjectId } from '../../../../client/src/adapter/types';
  import PermanentCard from './PermanentCard.svelte';
  let { ids, state, rowType, oninspect }: { ids: ObjectId[]; state: GameState; rowType: 'creatures' | 'lands' | 'support' | 'planeswalkers' | 'other'; oninspect: (object: GameObject) => void } = $props();
  const justify = { creatures: '[justify-content:safe_center]', lands: 'justify-start', support: '[justify-content:safe_flex-end]', planeswalkers: '[justify-content:safe_flex-end]', other: '[justify-content:safe_flex-end]' };
</script>
{#if ids.length}<div data-battlefield-row={rowType} class={`flex min-w-0 flex-wrap items-center gap-2 overflow-visible px-2 py-3 ${justify[rowType]}`}>{#each ids as id (id)}{@const object = state.objects[id]}{#if object}<PermanentCard {object} counterDisplay={state.derived?.counter_display?.[String(id)]} keywordBadges={state.derived?.battlefield_keyword_badges?.[String(id)]} {oninspect} />{/if}{/each}</div>{/if}
