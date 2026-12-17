<script lang="ts">
  import { game } from "../lib/store/game.svelte";
  import { actionForObject } from "../lib/viewmodel/board";
  import PlayerPanel from "./PlayerPanel.svelte";
  import BattlefieldView from "./BattlefieldView.svelte";
  import StackZone from "./StackZone.svelte";
  import Hand from "./Hand.svelte";
  import LogPanel from "./LogPanel.svelte";
  import DecisionPanel from "./DecisionPanel.svelte";
  import GameOverOverlay from "./GameOverOverlay.svelte";
  import type { GameObject } from "../lib/engine/types";

  const snapshot = $derived(game.snapshot);
  const state = $derived(snapshot?.state ?? null);
  const legal = $derived(snapshot?.legalResult ?? null);

  const playableIds = $derived.by(() => {
    const set = new Set<number>();
    if (!legal) return set;
    for (const action of legal.actions) {
      if (
        (action.type === "CastSpell" || action.type === "PlayLand") &&
        action.data
      ) {
        set.add(action.data.object_id);
      }
    }
    return set;
  });

  function actionFor(obj: GameObject) {
    return actionForObject(legal, obj.id);
  }

  function oncard(action: Parameters<typeof game.dispatch>[0], _obj: GameObject) {
    game.dispatch(action);
  }

  function onHandCard(id: number) {
    const action = actionForObject(legal, id);
    if (action) game.dispatch(action);
  }
</script>

{#if state && snapshot}
  <div class="game">
    <header class="topbar">
      <button class="menu-btn" onclick={() => game.reset()}>← Menu</button>
      <div class="title">
        <span class="turn">Turn {state.turn_number}</span>
        <span class="phase">{state.phase}</span>
      </div>
      <div class="spacer"></div>
    </header>

    <div class="body">
      <div class="play">
        <div class="opponent">
          <PlayerPanel {state} player={1} label="Opponent" />
          <div class="opp-hand">
            {#each state.players[1]?.hand ?? [] as id (id)}
              <div class="card-back"></div>
            {/each}
          </div>
        </div>

        <StackZone {state} />

        <BattlefieldView {state} viewer={0} {actionFor} {oncard} />

        <div class="you">
          <PlayerPanel {state} player={0} label="You" />
          <Hand {state} player={0} {playableIds} oncard={onHandCard} />
        </div>

        <DecisionPanel {snapshot} />
      </div>

      <aside class="sidebar">
        <LogPanel entries={game.log} />
      </aside>
    </div>

    <GameOverOverlay {snapshot} />
  </div>
{:else}
  <div class="loading">Loading game…</div>
{/if}

<style>
  .game {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    padding: 10px 14px;
    gap: 10px;
  }

  .topbar {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .menu-btn {
    font-size: 12px;
    padding: 4px 10px;
  }

  .title {
    display: flex;
    gap: 10px;
    align-items: baseline;
  }

  .turn {
    font-weight: 700;
  }

  .phase {
    color: var(--warn);
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  .body {
    display: grid;
    grid-template-columns: 1fr 300px;
    gap: 12px;
    flex: 1;
    min-height: 0;
  }

  @media (max-width: 900px) {
    .body {
      grid-template-columns: 1fr;
    }

    .sidebar {
      min-height: 220px;
    }
  }

  .play {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }

  .opponent,
  .you {
    display: flex;
    gap: 12px;
    align-items: center;
    background: var(--bg-raised);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 8px 12px;
  }

  .opp-hand {
    display: flex;
    gap: 3px;
    flex-wrap: wrap;
  }

  .card-back {
    width: 26px;
    height: 36px;
    border-radius: 3px;
    background: repeating-linear-gradient(
      45deg,
      #1b2a44,
      #1b2a44 5px,
      #16233a 5px,
      #16233a 10px
    );
    border: 1px solid rgba(120, 160, 255, 0.3);
  }

  .sidebar {
    min-height: 0;
    display: flex;
  }

  .loading {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    color: var(--text-dim);
  }
</style>
