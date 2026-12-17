<script lang="ts">
  import type { GameState, PlayerId } from "../lib/engine/types";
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
</script>

<div class="fan">
  {#each cards as obj (obj.id)}
    <div class="slot">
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
  .fan {
    display: flex;
    justify-content: center;
    align-items: flex-end;
    padding: 18px 24px 4px;
    min-height: 76px;
    max-width: 92vw;
  }

  /* Fan overlap: later cards tuck under earlier ones, like a held hand. */
  .slot + .slot {
    margin-left: -30px;
  }

  .slot {
    transition: transform 0.16s ease;
    transform-origin: bottom center;
  }

  .slot:hover {
    transform: translateY(-10px);
    z-index: 6;
    position: relative;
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
