<script lang="ts">
  import type { GameState, PlayerId } from "../lib/engine/types";
  import Card from "./Card.svelte";

  let {
    state,
    player,
    compact = false,
    oncard,
    playableIds = new Set<number>(),
  }: {
    state: GameState;
    player: PlayerId;
    compact?: boolean;
    oncard?: ((id: number) => void) | undefined;
    playableIds?: Set<number>;
  } = $props();

  const p = $derived(state.players.find((pl) => pl.id === player));
  const cards = $derived(
    (p?.hand ?? [])
      .map((id) => state.objects[String(id)])
      .filter((o) => o && o.display_visible_to_viewer !== false),
  );
</script>

<div class="hand" class:compact>
  {#each cards as obj (obj.id)}
    <Card
      {obj}
      {state}
      size={compact ? "small" : "normal"}
      playable={playableIds.has(obj.id)}
      onplay={oncard ? () => oncard(obj.id) : undefined}
    />
  {:else}
    <span class="empty">{player === 0 ? "No cards in hand" : ""}</span>
  {/each}
</div>

<style>
  .hand {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: flex-end;
    min-height: 60px;
    padding: 6px 4px;
  }

  .hand.compact {
    gap: 4px;
    min-height: 44px;
    padding: 2px;
  }

  .empty {
    color: var(--text-dim);
    font-size: 12px;
    align-self: center;
  }
</style>
