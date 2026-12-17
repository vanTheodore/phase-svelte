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

<div class="decision" class:waiting={!mine && wf.type !== "GameOver"}>
  <span class="label">{label}</span>

  <div class="actions">
    {#if isMulligan}
      <button class="primary" onclick={() => game.dispatch({ type: "MulliganDecision", data: { choice: { type: "Keep" } } })}>
        Keep hand
      </button>
      <button onclick={() => game.dispatch({ type: "MulliganDecision", data: { choice: { type: "Mulligan" } } })}>
        Mulligan
      </button>
    {:else if isPriority}
      <button class="primary" onclick={() => game.dispatch({ type: "PassPriority" })} disabled={game.busy}>
        Pass priority
      </button>
      <span class="hint">Play lands and cast creatures from your hand</span>
    {:else if isAttackers}
      {#if attackAll()}
        <button class="primary" onclick={() => attackAll() && game.dispatch(attackAll()!)} disabled={game.busy}>
          Attack with all
        </button>
      {/if}
      <button onclick={() => game.dispatch({ type: "DeclareAttackers", data: { attacks: [] } })} disabled={game.busy}>
        No attacks
      </button>
    {:else if isBlockers}
      {#if blockAll()}
        <button class="primary" onclick={() => blockAll() && game.dispatch(blockAll()!)} disabled={game.busy}>
          Block with all
        </button>
      {/if}
      <button onclick={() => game.dispatch({ type: "DeclareBlockers", data: { assignments: [] } })} disabled={game.busy}>
        No blocks
      </button>
    {:else if wf.type === "GameOver"}
      <button class="primary" onclick={() => game.start()}>New game</button>
      <button onclick={() => game.reset()}>Back to menu</button>
    {:else}
      <span class="spinner" class:active={game.aiPending}></span>
      <span class="hint">{game.aiPending ? "Opponent is thinking…" : "Waiting…"}</span>
    {/if}

    {#if wf.type !== "GameOver"}
      <button class="danger" onclick={() => game.dispatch({ type: "Concede" })} disabled={game.busy}>
        Concede
      </button>
    {/if}
  </div>

  {#if game.error}
    <div class="error">{game.error}</div>
  {/if}
</div>

<style>
  .decision {
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 10px 14px;
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
  }

  .decision.waiting {
    opacity: 0.9;
  }

  .label {
    font-weight: 600;
    color: #cfe1ff;
  }

  .actions {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
  }

  .hint {
    color: var(--text-dim);
    font-size: 12px;
  }

  .danger {
    border-color: rgba(229, 83, 75, 0.5);
    color: #ffb3ae;
    margin-left: auto;
  }

  .spinner {
    width: 14px;
    height: 14px;
    border: 2px solid var(--border);
    border-top-color: var(--accent);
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
    color: var(--bad);
    font-size: 12px;
    width: 100%;
  }
</style>
