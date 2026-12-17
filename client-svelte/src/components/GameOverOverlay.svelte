<script lang="ts">
  import type { EngineSnapshot } from "../lib/engine/types";
  import { game } from "../lib/store/game.svelte";
  import { waitingLabel } from "../lib/viewmodel/board";

  let { snapshot }: { snapshot: EngineSnapshot } = $props();

  const winner = $derived(
    snapshot.state.waiting_for.type === "GameOver"
      ? (snapshot.state.waiting_for.data as { winner: number | null }).winner
      : undefined,
  );
</script>

{#if winner !== undefined}
  <div class="overlay">
    <div class="dialog">
      <h1 class:win={winner === 0} class:lose={winner === 1}>
        {waitingLabel(snapshot.state)}
      </h1>
      <p>
        {#if winner === 0}You won the game.{:else if winner === 1}The opponent won the game.{:else}The game ended in a draw.{/if}
      </p>
      <div class="buttons">
        <button class="primary" onclick={() => game.start()}>Play again</button>
        <button onclick={() => game.reset()}>Main menu</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(5, 8, 12, 0.78);
    display: grid;
    place-items: center;
    z-index: 50;
    backdrop-filter: blur(3px);
  }

  .dialog {
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 32px 44px;
    text-align: center;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
  }

  h1 {
    font-size: 34px;
    margin-bottom: 6px;
  }

  h1.win {
    color: var(--good);
  }

  h1.lose {
    color: var(--bad);
  }

  p {
    color: var(--text-dim);
    margin: 0 0 22px;
  }

  .buttons {
    display: flex;
    gap: 10px;
    justify-content: center;
  }
</style>
