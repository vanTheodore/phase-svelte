<script lang="ts">
  import type { GameAction, GameObject, GameState } from "../lib/engine/types";
  import { battlefieldFor } from "../lib/viewmodel/board";
  import Card from "./Card.svelte";

  let {
    state,
    viewer = 0,
    actionFor,
    oncard,
  }: {
    state: GameState;
    viewer?: number;
    actionFor: (obj: GameObject) => GameAction | null;
    oncard: (action: GameAction, obj: GameObject) => void;
  } = $props();

  const rows = $derived(battlefieldFor(state, viewer));

  function click(obj: GameObject) {
    const action = actionFor(obj);
    if (action) oncard(action, obj);
  }
</script>

<div class="field">
  <div class="side theirs">
    <span class="side-label">Opponent</span>
    <div class="row">
      {#each rows.theirs.creatures as obj (obj.id)}
        <Card {obj} {state} size="small" onplay={rows.theirs.creatures.length > 0 ? () => click(obj) : undefined} />
      {/each}
      {#each rows.theirs.other as obj (obj.id)}
        <Card {obj} {state} size="small" />
      {/each}
    </div>
    <div class="row lands">
      {#each rows.theirs.lands as obj (obj.id)}
        <Card {obj} {state} size="small" />
      {/each}
    </div>
  </div>

  <div class="divider"></div>

  <div class="side mine">
    <span class="side-label">You</span>
    <div class="row lands">
      {#each rows.mine.lands as obj (obj.id)}
        <Card {obj} {state} size="small" onplay={() => click(obj)} />
      {/each}
    </div>
    <div class="row">
      {#each rows.mine.creatures as obj (obj.id)}
        <Card {obj} {state} size="small" onplay={() => click(obj)} />
      {/each}
      {#each rows.mine.other as obj (obj.id)}
        <Card {obj} {state} size="small" />
      {/each}
    </div>
  </div>
</div>

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    background:
      radial-gradient(ellipse at center, rgba(79, 140, 255, 0.06), transparent 70%),
      var(--bg-raised);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 10px;
  }

  .side {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .side-label {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--text-dim);
  }

  .row {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    min-height: 52px;
    align-items: center;
  }

  .row.lands {
    min-height: 44px;
    opacity: 0.95;
  }

  .divider {
    height: 1px;
    background: var(--border);
    margin: 4px 0;
  }
</style>
