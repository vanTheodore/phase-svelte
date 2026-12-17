<script lang="ts">
  import type { GameAction, GameObject, GameState } from "../lib/engine/types";
  import { battlefieldFor } from "../lib/viewmodel/board";
  import Card from "./Card.svelte";

  let {
    state,
    side,
    actionFor,
    oncard,
  }: {
    state: GameState;
    side: "theirs" | "mine";
    actionFor: (obj: GameObject) => GameAction | null;
    oncard: (action: GameAction, obj: GameObject) => void;
  } = $props();

  const rows = $derived(battlefieldFor(state, 0));
  const group = $derived(side === "theirs" ? rows.theirs : rows.mine);

  // Seating order: the opponent's lands sit at their back edge (top, above
  // their creatures); yours sit at yours (bottom, below your creatures).
  const landFirst = $derived(side === "theirs");

  function click(obj: GameObject) {
    const action = actionFor(obj);
    if (action) oncard(action, obj);
  }
</script>

<div class="zone {side}">
  {#if landFirst}
    <div class="row lands">
      {#each group.lands as obj (obj.id)}
        <Card {obj} {state} size="field" onplay={() => click(obj)} />
      {/each}
    </div>
    <div class="row creatures">
      {#each group.creatures as obj (obj.id)}
        <Card {obj} {state} size="field" onplay={() => click(obj)} />
      {/each}
      {#each group.other as obj (obj.id)}
        <Card {obj} {state} size="field" />
      {/each}
    </div>
  {:else}
    <div class="row creatures">
      {#each group.creatures as obj (obj.id)}
        <Card {obj} {state} size="field" onplay={() => click(obj)} />
      {/each}
      {#each group.other as obj (obj.id)}
        <Card {obj} {state} size="field" />
      {/each}
    </div>
    <div class="row lands">
      {#each group.lands as obj (obj.id)}
        <Card {obj} {state} size="field" onplay={() => click(obj)} />
      {/each}
    </div>
  {/if}
</div>

<style>
  .zone {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: center;
    min-height: 40px;
  }

  .row {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    min-height: 36px;
    perspective: 900px;
  }

  .row.lands {
    min-height: 30px;
    opacity: 0.96;
  }

  /* The opponent's row reads slightly tilted, like the real table. */
  .zone.theirs .row.creatures > :global(*) {
    transform: rotate(-1.5deg);
  }

  .zone.theirs .row.creatures > :global(*:nth-child(even)) {
    transform: rotate(1.2deg);
  }
</style>
