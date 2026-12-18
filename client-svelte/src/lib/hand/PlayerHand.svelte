<script lang="ts">
  import type { GameAction, GameObject, GameState, ObjectAction, ObjectId } from '../../../../client/src/adapter/types';
  import { fanGeometry } from '../../../../client/src/components/card/fanGeometry';
  import CardImage from '../card/CardImage.svelte';
  import { useAnimationStore } from '../../../../client/src/stores/animationStoreCore';
  import { toReadable } from '../zustand-readable';
  const animation = toReadable(useAnimationStore);
  import { decideCardRelease, movedPastPanStart } from '../../../../client/src/game/cardGesture/release';
  import { resolveDirectPlayOrCastAction, playOrCastActionsForObject } from '../../../../client/src/viewmodel/cardActionChoice';
  let { state, ids, oninspect, actions, onplay, disabled = false }: { state: GameState; ids: ObjectId[]; oninspect: (object: GameObject) => void; actions: Record<string, ObjectAction[]>; onplay: (action: GameAction) => void; disabled?: boolean } = $props();
  let gesture: { id: ObjectId; x: number; y: number; pointerId: number } | null = null;
  let suppressClick = false;
  function pointerDown(event: PointerEvent, id: ObjectId) {
    if (disabled || event.button !== 0) return;
    gesture = { id, x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }
  function pointerUp(event: PointerEvent, object: GameObject) {
    if (!gesture || gesture.id !== object.id || gesture.pointerId !== event.pointerId) return;
    const offset = { x: event.clientX - gesture.x, y: event.clientY - gesture.y };
    gesture = null;
    if (!movedPastPanStart(offset)) return;
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
    const rect = (event.currentTarget as HTMLElement).closest('[data-hand-fan]')?.getBoundingClientRect();
    const insideHand = !!rect && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    const offered = playOrCastActionsForObject(actions, object.id);
    const release = decideCardRelease({ source: 'hand', offset, insideHand, reorderAllowed: false, eligible: offered.length > 0, disabled });
    if (release.kind === 'play') {
      const action = resolveDirectPlayOrCastAction(actions, object);
      if (action) onplay(action); else oninspect(object);
    }
  }
  function inspect(object: GameObject) { if (suppressClick) { suppressClick = false; return; } oninspect(object); }
  let geometry = $derived(fanGeometry(ids.length, '--hand-card-w', 'wide'));
</script>
<section aria-label="Your hand" class="relative w-full overflow-visible" style="--hand-card-w: min(96px, 15vw); --hand-card-h: calc(var(--hand-card-w) * 1.4)">
  <div data-hand-fan class="flex min-w-full items-start justify-center px-5">{#each ids as id, i (id)}{@const object = state.objects[id]}{#if object}<button type="button" data-hand-card data-object-id={id} data-hand-playable={playOrCastActionsForObject(actions, id).length > 0 ? "" : undefined} aria-label={object.display_visible_to_viewer ? `Inspect ${object.name}` : 'Inspect hidden card'} onpointerdown={(event) => pointerDown(event, id)} onpointerup={(event) => pointerUp(event, object)} onpointercancel={() => { gesture = null; }} onclick={() => inspect(object)} class="relative touch-none rounded-lg leading-none transition-transform hover:-translate-y-2 focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-cyan-300" style:margin-left={i ? geometry.overlap : undefined} style:transform={`rotate(${geometry.rotation(i)}deg) translateY(${geometry.arc(i)}px)`} style:visibility={$animation.flightVeiledObjectIds.has(id) ? 'hidden' : undefined}><CardImage {object} className="h-[var(--hand-card-h)] w-[var(--hand-card-w)] rounded-lg border border-slate-600" /></button>{/if}{/each}</div>
</section>
