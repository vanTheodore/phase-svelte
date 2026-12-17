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
      <div class="section-label">Game over</div>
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
    background: rgba(3, 5, 12, 0.78);
    display: grid;
    place-items: center;
    z-index: 50;
    backdrop-filter: blur(4px);
  }

  .dialog {
    background: var(--color-surface-modal);
    border: 1px solid var(--color-hairline);
    border-radius: var(--radius-panel);
    padding: 34px 48px;
    text-align: center;
    box-shadow: var(--shadow-modal);
  }

  h1 {
    font-size: 36px;
    margin: 6px 0 6px;
  }

  h1.win {
    color: var(--color-jade-text);
  }

  h1.lose {
    color: #fda4af;
  }

  p {
    color: var(--color-fg-muted);
    margin: 0 0 24px;
  }

  .buttons {
    display: flex;
    gap: 10px;
    justify-content: center;
  }

  .buttons button {
    min-height: 40px;
    padding: 8px 22px;
    border-radius: 10px;
    font-size: 14px;
    font-weight: 500;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid var(--color-hairline);
    color: var(--color-fg);
    cursor: pointer;
    transition:
      border-color 0.15s ease,
      background-color 0.15s ease;
  }

  .buttons button:hover {
    border-color: var(--color-hairline-hover);
    background: rgba(255, 255, 255, 0.08);
  }

  .buttons button.primary {
    background: linear-gradient(180deg, rgba(245, 158, 11, 0.22), rgba(245, 158, 11, 0.12));
    border-color: rgba(245, 158, 11, 0.5);
    color: var(--color-ember-text);
    font-weight: 600;
  }

  .buttons button.primary:hover {
    border-color: var(--color-ember);
    background: linear-gradient(180deg, rgba(245, 158, 11, 0.3), rgba(245, 158, 11, 0.18));
  }
</style>
