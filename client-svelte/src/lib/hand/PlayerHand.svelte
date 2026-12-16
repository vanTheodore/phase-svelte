<script lang="ts">
  import type { GameObject, GameState, ObjectId } from '../../../../client/src/adapter/types';
  import { fanGeometry } from '../../../../client/src/components/card/fanGeometry';
  import CardImage from '../card/CardImage.svelte';
  let { state, ids, oninspect }: { state: GameState; ids: ObjectId[]; oninspect: (object: GameObject) => void } = $props();
  let geometry = $derived(fanGeometry(ids.length, '--hand-card-w', 'wide'));
</script>
<section aria-label="Your hand" class="relative overflow-x-auto overflow-y-visible py-4" style="--hand-card-w: 96px; --hand-card-h: 144px">
  <h2 class="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-300">Your hand</h2>
  <div class="flex w-max min-w-full items-start justify-center px-5">{#each ids as id, i (id)}{@const object = state.objects[id]}{#if object}<button type="button" data-hand-card data-object-id={id} aria-label={object.display_visible_to_viewer ? `Inspect ${object.name}` : 'Inspect hidden card'} onclick={() => oninspect(object)} class="relative rounded-lg leading-none transition-transform hover:-translate-y-2 focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-cyan-300" style:margin-left={i ? geometry.overlap : undefined} style:transform={`rotate(${geometry.rotation(i)}deg) translateY(${geometry.arc(i)}px)`}><CardImage {object} className="h-36 w-24 rounded-lg border border-slate-600" /></button>{/if}{/each}</div>
</section>
