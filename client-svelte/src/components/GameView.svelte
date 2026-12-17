<script lang="ts">
  import { game } from "../lib/store/game.svelte";
  import { actionForObject, waitingLabel } from "../lib/viewmodel/board";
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
      if ((action.type === "CastSpell" || action.type === "PlayLand") && action.data) {
        set.add(action.data.object_id);
      }
    }
    return set;
  });

  const humanPriority = $derived(
    state !== null &&
      (state.waiting_for.type === "Priority" ||
        state.waiting_for.type === "DeclareAttackers" ||
        state.waiting_for.type === "DeclareBlockers") &&
      legal !== null &&
      legal.actions.length > 0,
  );
  const oppWindow = $derived(
    state !== null &&
      state.waiting_for.type !== "GameOver" &&
      !humanPriority &&
      !(state.waiting_for.type === "MulliganDecision" && (legal?.actions.length ?? 0) > 0),
  );

  function actionFor(obj: GameObject) {
    return actionForObject(legal, obj.id);
  }

  function oncard(action: Parameters<typeof game.dispatch>[0]) {
    game.dispatch(action);
  }

  function onHandCard(id: number) {
    const action = actionForObject(legal, id);
    if (action) game.dispatch(action);
  }

  const status = $derived(state ? waitingLabel(state) : "");
</script>

{#if state && snapshot}
  <div class="table" class:log-open={game.logOpen}>
    <!-- Priority wash: jade glow rises for you, rose for the opponent. -->
    <div class="state-light" class:lit={humanPriority || oppWindow} data-tone={humanPriority ? "emerald" : "rose"}></div>
    <div class="vignette"></div>

    <!-- Turn / phase chip -->
    <header class="top-chip">
      <span class="turn">Turn {state.turn_number}</span>
      <span class="sep">·</span>
      <span class="phase">{state.phase}</span>
      <span class="sep">·</span>
      <span class="status" class:mine={humanPriority}>{status}</span>
    </header>

    <!-- Opponent seat: top-left pill + top-center card-back fan + piles right -->
    <div class="opp-band">
      <div class="seat opp-seat" class:active={state.active_player === 1} class:has-prio={state.priority_player === 1 && state.waiting_for.type !== "GameOver"}>
        <span class="seat-name">Opponent</span>
        <span class="life">{state.players[1]?.life ?? "—"}</span>
        {#if (state.players[1]?.poison_counters ?? 0) > 0}
          <span class="poison">☠ {state.players[1].poison_counters}</span>
        {/if}
      </div>

      <div class="opp-fan" aria-label="Opponent hand">
        {#each state.players[1]?.hand ?? [] as id (id)}
          <div class="fan-back"></div>
        {/each}
      </div>

      <div class="opp-piles">
        <span class="pile" title="Library">📚 {state.players[1]?.library.length ?? 0}</span>
        <span class="pile" title="Graveyard">🗑 {state.players[1]?.graveyard.length ?? 0}</span>
      </div>
    </div>

    <!-- Opponent permanents -->
    <div class="opp-board">
      <BattlefieldView {state} side="theirs" {actionFor} {oncard} />
    </div>

    <!-- Stack rail (right) -->
    <aside class="stack-rail">
      <StackZone {state} />
    </aside>

    <!-- Your permanents -->
    <div class="my-board">
      <BattlefieldView {state} side="mine" {actionFor} {oncard} />
    </div>

    <!-- Bottom: piles · life+hand · corner actions -->
    <footer class="bottom-bar">
      <div class="piles">
        <span class="pile" title="Exile">⌀ {state.exile.length}</span>
        <span class="pile" title="Library">📚 {state.players[0]?.library.length ?? 0}</span>
        <span class="pile" title="Graveyard">🗑 {state.players[0]?.graveyard.length ?? 0}</span>
      </div>

      <div class="center">
        <div class="life-pill" class:active={state.active_player === 0} class:has-prio={humanPriority}>
          <span class="seat-name">Player 1</span>
          <span class="life">{state.players[0]?.life ?? "—"}</span>
          {#if (state.players[0]?.poison_counters ?? 0) > 0}
            <span class="poison">☠ {state.players[0].poison_counters}</span>
          {/if}
        </div>
        <Hand {state} player={0} {playableIds} oncard={onHandCard} />
      </div>

      <div class="corner">
        <DecisionPanel {snapshot} />
      </div>
    </footer>

    <!-- Log drawer -->
    <div class="log-dock" class:open={game.logOpen}>
      <button class="log-toggle" onclick={() => game.toggleLog()}>
        {game.logOpen ? "Close log" : "Log"}
      </button>
      {#if game.logOpen}
        <div class="log-body">
          <LogPanel entries={game.log} />
        </div>
      {/if}
    </div>

    <GameOverOverlay {snapshot} />
  </div>
{:else}
  <div class="loading">Loading table…</div>
{/if}

<style>
  .table {
    position: fixed;
    inset: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    background:
      url("/scene.webp") center / cover no-repeat,
      var(--bg-app);
    font-size: 13px;
  }

  .vignette {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      radial-gradient(
        circle at center,
        transparent 38%,
        rgba(0, 0, 0, 0.18) 70%,
        rgba(0, 0, 0, 0.5) 100%
      );
    z-index: 1;
  }

  /* State wash — the React client's `.state-light`: a coloured radial that
     rises from your edge when you have a decision. */
  .state-light {
    position: absolute;
    left: -10%;
    right: -10%;
    bottom: -8%;
    height: 58%;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.45s ease;
    z-index: 1;
    background: radial-gradient(
      55% 100% at 50% 100%,
      rgba(251, 113, 133, 0.16),
      rgba(2, 6, 23, 0.25) 45%,
      transparent 78%
    );
  }

  .state-light[data-tone="emerald"] {
    background: radial-gradient(
      75% 100% at 50% 100%,
      rgba(52, 211, 153, 0.3),
      rgba(2, 20, 14, 0.3) 45%,
      transparent 78%
    );
  }

  .state-light.lit {
    opacity: 1;
    animation: breathe 2.4s ease-in-out infinite;
  }

  @keyframes breathe {
    50% {
      opacity: 0.65;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .state-light.lit {
      animation: none;
    }
  }

  /* ── Turn/phase chip ─────────────────────────────────────────────── */
  .top-chip {
    position: absolute;
    top: 8px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 10;
    display: flex;
    gap: 8px;
    align-items: center;
    background: rgba(11, 16, 32, 0.85);
    border: 1px solid var(--color-hairline);
    border-radius: 9999px;
    padding: 5px 16px;
    backdrop-filter: blur(6px);
    box-shadow: var(--shadow-panel);
    white-space: nowrap;
  }

  .turn {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .phase {
    color: var(--color-ember-soft);
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-weight: 600;
  }

  .sep {
    color: var(--color-fg-faint);
  }

  .status {
    color: var(--color-fg-muted);
    font-size: 12px;
  }

  .status.mine {
    color: var(--color-jade-text);
    font-weight: 600;
  }

  /* ── Opponent band ───────────────────────────────────────────────── */
  .opp-band {
    position: relative;
    z-index: 5;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: start;
    padding: 10px 12px 0;
    gap: 12px;
  }

  .seat {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    background: rgba(11, 16, 32, 0.88);
    border: 1px solid var(--color-hairline);
    border-radius: var(--radius-row);
    padding: 6px 14px;
    box-shadow: var(--shadow-panel);
    backdrop-filter: blur(6px);
  }

  .seat.active {
    border-color: rgba(245, 158, 11, 0.5);
  }

  .seat.has-prio {
    border-color: rgba(52, 211, 153, 0.65);
    box-shadow:
      0 0 0 1px rgba(52, 211, 153, 0.35),
      var(--shadow-panel);
  }

  .opp-seat.has-prio {
    border-color: rgba(251, 113, 133, 0.65);
    box-shadow:
      0 0 0 1px rgba(251, 113, 133, 0.35),
      var(--shadow-panel);
  }

  .seat-name {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: var(--color-fg-muted);
    font-weight: 600;
  }

  .life {
    font-size: 26px;
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }

  .poison {
    color: #86efac;
    font-size: 12px;
    font-weight: 600;
  }

  .opp-fan {
    display: flex;
    justify-content: center;
    padding-top: 2px;
    min-height: 54px;
  }

  .fan-back {
    width: 40px;
    height: 56px;
    border-radius: 4px;
    border: 1px solid rgba(0, 0, 0, 0.7);
    background:
      url("https://backs.scryfall.io/normal/0/a/0aeebaf5-8c7d-4636-9e82-8c27447861f7.jpg")
        center / cover no-repeat,
      #2b1a10;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
  }

  .fan-back + .fan-back {
    margin-left: -18px;
  }

  .opp-piles,
  .piles {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
  }

  .piles {
    justify-content: flex-start;
    align-self: flex-end;
    padding-bottom: 10px;
  }

  .pile {
    background: rgba(11, 16, 32, 0.85);
    border: 1px solid var(--color-hairline);
    border-radius: 8px;
    padding: 4px 9px;
    font-size: 12px;
    color: var(--color-fg-muted);
    backdrop-filter: blur(6px);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  /* ── Board zones ─────────────────────────────────────────────────── */
  .opp-board,
  .my-board {
    position: relative;
    z-index: 4;
    padding: 6px 12px;
  }

  .opp-board {
    margin-top: 4px;
  }

  .my-board {
    margin-top: auto;
  }

  .stack-rail {
    position: absolute;
    right: 10px;
    top: 22%;
    width: 216px;
    z-index: 8;
  }

  /* ── Bottom bar ──────────────────────────────────────────────────── */
  .bottom-bar {
    position: relative;
    z-index: 6;
    display: grid;
    grid-template-columns: minmax(150px, 1fr) auto minmax(240px, 1fr);
    align-items: end;
    gap: 12px;
    padding: 0 12px 8px;
  }

  .center {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .life-pill {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    background: rgba(11, 16, 32, 0.92);
    border: 1px solid var(--color-hairline);
    border-radius: var(--radius-row);
    padding: 6px 20px;
    box-shadow: var(--shadow-panel);
    backdrop-filter: blur(6px);
  }

  .life-pill.active {
    border-color: rgba(245, 158, 11, 0.5);
  }

  .life-pill.has-prio {
    border-color: rgba(52, 211, 153, 0.7);
    box-shadow:
      0 0 0 1px rgba(52, 211, 153, 0.4),
      var(--shadow-panel);
  }

  .life-pill .life {
    font-size: 34px;
  }

  .corner {
    justify-self: end;
    max-width: 300px;
    width: 100%;
  }

  /* ── Log dock ────────────────────────────────────────────────────── */
  .log-dock {
    position: absolute;
    top: 52px;
    right: 10px;
    z-index: 12;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 6px;
  }

  .log-dock.open {
    right: 10px;
    top: 52px;
    bottom: 12px;
    width: 300px;
  }

  .log-toggle {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    padding: 4px 12px;
    border-radius: 9999px;
    background: rgba(11, 16, 32, 0.85);
    backdrop-filter: blur(6px);
  }

  .log-body {
    flex: 1;
    min-height: 0;
    display: flex;
  }

  .log-body :global(.log) {
    flex: 1;
  }

  /* Stack rail dims behind the open log */
  .table.log-open .stack-rail {
    opacity: 0.35;
    transition: opacity 0.2s ease;
  }

  .loading {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    color: var(--color-fg-muted);
    background: var(--bg-app);
  }

  @media (max-width: 1023px) {
    .stack-rail {
      display: none;
    }

    .bottom-bar {
      grid-template-columns: auto 1fr auto;
    }

    .log-dock.open {
      width: min(300px, 86vw);
    }
  }
</style>
