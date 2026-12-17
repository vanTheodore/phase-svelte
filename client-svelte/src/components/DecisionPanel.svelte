<script lang="ts">
  import type { EngineSnapshot, GameAction } from "../lib/engine/types";
  import { game } from "../lib/store/game.svelte";
  import { waitingLabel } from "../lib/viewmodel/board";

  let { snapshot }: { snapshot: EngineSnapshot } = $props();

  const wf = $derived(snapshot.state.waiting_for);
  const legal = $derived(snapshot.legalResult);
  const mine = $derived(legal.actions.length > 0);
  const label = $derived(waitingLabel(snapshot.state));

  function attackAll(): GameAction | null {
    const acts = legal.actions.filter(
      (a) => a.type === "DeclareAttackers" && (a.data?.attacks?.length ?? 0) > 0,
    ) as (GameAction & { type: "DeclareAttackers" })[];
    return acts.length > 0 ? acts[acts.length - 1] : null;
  }

  function blockAll(): GameAction | null {
    const acts = legal.actions.filter(
      (a) => a.type === "DeclareBlockers" && (a.data?.assignments?.length ?? 0) > 0,
    ) as (GameAction & { type: "DeclareBlockers" })[];
    return acts.length > 0 ? acts[0] : null;
  }

  const isMulligan = $derived(wf.type === "MulliganDecision" && mine);
  const isPriority = $derived(wf.type === "Priority" && mine);
  const isAttackers = $derived(wf.type === "DeclareAttackers" && mine);
  const isBlockers = $derived(wf.type === "DeclareBlockers" && mine);
</script>

<div class="corner-panel">
  {#if wf.type === "GameOver"}
    <div class="row-secondary">
      <button onclick={() => game.start()}>New game</button>
      <button onclick={() => game.reset()}>Menu</button>
    </div>
  {:else if isMulligan}
    <div class="offer">{label}</div>
    <button class="primary" onclick={() => game.dispatch({ type: "MulliganDecision", data: { choice: { type: "Keep" } } })}>
      Keep hand
    </button>
    <div class="row-secondary">
      <button onclick={() => game.dispatch({ type: "MulliganDecision", data: { choice: { type: "Mulligan" } } })}>
        Mulligan
      </button>
      <button class="danger" onclick={() => game.dispatch({ type: "Concede" })}>Concede</button>
    </div>
  {:else if isPriority}
    <button class="primary" onclick={() => game.dispatch({ type: "PassPriority" })} disabled={game.busy}>
      Pass turn
    </button>
    <div class="row-secondary">
      <span class="note">Play lands & cast creatures from hand</span>
      <button class="danger" onclick={() => game.dispatch({ type: "Concede" })} disabled={game.busy}>
        Concede
      </button>
    </div>
  {:else if isAttackers}
    {#if attackAll()}
      <button class="primary" onclick={() => { const a = attackAll(); if (a) game.dispatch(a); }} disabled={game.busy}>
        Attack with all
      </button>
    {/if}
    <div class="row-secondary">
      <button onclick={() => game.dispatch({ type: "DeclareAttackers", data: { attacks: [] } })} disabled={game.busy}>
        No attacks
      </button>
      <button class="danger" onclick={() => game.dispatch({ type: "Concede" })} disabled={game.busy}>
        Concede
      </button>
    </div>
  {:else if isBlockers}
    {#if blockAll()}
      <button class="primary" onclick={() => { const a = blockAll(); if (a) game.dispatch(a); }} disabled={game.busy}>
        Block with all
      </button>
    {/if}
    <div class="row-secondary">
      <button onclick={() => game.dispatch({ type: "DeclareBlockers", data: { assignments: [] } })} disabled={game.busy}>
        No blocks
      </button>
      <button class="danger" onclick={() => game.dispatch({ type: "Concede" })} disabled={game.busy}>
        Concede
      </button>
    </div>
  {:else}
    <div class="row-secondary waiting">
      <span class="spinner" class:active={game.aiPending}></span>
      <span class="note">{game.aiPending ? "Opponent is thinking…" : label}</span>
    </div>
  {/if}

  {#if game.error}
    <div class="error">{game.error}</div>
  {/if}
</div>

<style>
  .corner-panel {
    display: flex;
    flex-direction: column;
    gap: 6px;
    background: rgba(11, 16, 32, 0.9);
    border: 1px solid var(--color-hairline);
    border-radius: var(--radius-panel);
    padding: 8px;
    box-shadow: var(--shadow-panel);
    backdrop-filter: blur(8px);
  }

  .offer {
    font-size: 11px;
    color: var(--color-ember-soft);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    text-align: center;
    padding: 2px 4px 0;
  }

  .primary {
    min-height: 44px;
    font-size: 14px;
    font-weight: 600;
    border-radius: 10px;
  }

  .row-secondary {
    display: flex;
    gap: 6px;
  }

  .row-secondary > button {
    flex: 1;
    min-height: 36px;
    font-size: 12px;
    padding: 6px 8px;
  }

  .row-secondary .note {
    flex: 1;
    display: grid;
    place-items: center;
    text-align: center;
    font-size: 11px;
    color: var(--color-fg-meta);
    line-height: 1.3;
    padding: 0 4px;
  }

  .row-secondary.waiting {
    min-height: 44px;
    align-items: center;
    justify-content: center;
  }

  .danger {
    border-color: rgba(251, 113, 133, 0.35);
    color: #fda4af;
  }

  .danger:hover:not(:disabled) {
    border-color: rgba(251, 113, 133, 0.7);
    background: rgba(190, 18, 60, 0.16);
  }

  .spinner {
    width: 13px;
    height: 13px;
    border: 2px solid var(--color-hairline-hover);
    border-top-color: var(--color-ember);
    border-radius: 50%;
  }

  .spinner.active {
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .error {
    color: #fda4af;
    font-size: 11px;
    text-align: center;
  }
</style>
