<script lang="ts">
  import type { GameState, PlayerId } from "../lib/engine/types";
  import {
    handFanGeometry,
    handFanVerticalMetrics,
    playerHandFanSizingStyle,
  } from "../lib/hand/handFanPresentation";
  import Card from "./Card.svelte";

  let {
    state,
    player,
    oncard,
    playableIds = new Set<number>(),
  }: {
    state: GameState;
    player: PlayerId;
    oncard?: ((id: number) => void) | undefined;
    playableIds?: Set<number>;
  } = $props();

  const p = $derived(state.players.find((pl) => pl.id === player));
  const cards = $derived(
    (p?.hand ?? [])
      .map((id) => state.objects[String(id)])
      .filter((o) => o && o.display_visible_to_viewer !== false),
  );

  // Same numbers PlayerHand.tsx feeds the shared fan (wide profile, one
  // section — the port's exile/graveyard piles live in ZoneRail, not wings).
  const vertical = handFanVerticalMetrics(false);
  const fan = $derived(handFanGeometry(Math.max(cards.length, 1), "--hand-card-w", vertical.arcScale, 1));
  const sizing = $derived(playerHandFanSizingStyle(Math.max(cards.length, 1), 1));
</script>

<div
  class="hand-row"
  style:--hand-card-w={sizing["--hand-card-w"]}
  style:--hand-card-h={sizing["--hand-card-h"]}
  style:perspective="800px"
>
  {#each cards as obj, i (obj.id)}
    <div
      class="hand-slot"
      style:margin-left={i === 0 ? "0" : fan.overlap}
      style:--fan-rot="{fan.rotation(i)}deg"
      style:--fan-y="{vertical.restingY + fan.arc(i)}px"
      style:--fan-y-hover="{vertical.hoverY + fan.arc(i)}px"
      style:z-index={i}
    >
      <Card
        {obj}
        {state}
        size="hand"
        playable={playableIds.has(obj.id)}
        onplay={oncard ? () => oncard(obj.id) : undefined}
      />
    </div>
  {:else}
    <span class="empty">No cards in hand</span>
  {/each}
</div>

<style>
  /* PlayerHand.tsx container grammar: items-end row, viewport-capped fan
     sizing,800px perspective for the tilt. */
  .hand-row {
    position: relative;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    overflow: visible;
    padding: 4px 16px;
    min-height: calc(var(--card-h) * 0.7);
  }

  .hand-slot {
    position: relative;
    line-height: 0;
    transform: rotate(var(--fan-rot)) translateY(var(--fan-y));
    transform-origin: bottom center;
    transition: transform 0.16s ease;
  }

  /* React: whileHover y = hoverY + arcOffset, scale 1.08. */
  .hand-slot:hover {
    transform: rotate(var(--fan-rot)) translateY(var(--fan-y-hover)) scale(1.08);
    z-index: 50;
  }

  .empty {
    color: var(--color-fg-meta);
    font-size: 12px;
    align-self: center;
    background: rgba(11, 16, 32, 0.7);
    border: 1px dashed var(--color-hairline);
    border-radius: 8px;
    padding: 8px 16px;
  }
</style>
