<script lang="ts">
  import { game } from "../lib/store/game.svelte";
  import { actionForObject, waitingLabel } from "../lib/viewmodel/board";
  import BattlefieldView from "./BattlefieldView.svelte";
  import BattlefieldBackground from "./board/BattlefieldBackground.svelte";
  import StackZone from "./StackZone.svelte";
  import CombatLine from "./CombatLine.svelte";
  import AttackTargetLines from "./AttackTargetLines.svelte";
  import BlockAssignmentLines from "./BlockAssignmentLines.svelte";
  import Hand from "./Hand.svelte";
  import LogPanel from "./LogPanel.svelte";
  import DecisionPanel from "./DecisionPanel.svelte";
  import GameOverOverlay from "./GameOverOverlay.svelte";
  import GameMenu from "./chrome/GameMenu.svelte";
  import PreferencesModal from "./settings/PreferencesModal.svelte";
  import ZoneRail from "./ZoneRail.svelte";
  import PhaseStopBar from "./controls/PhaseStopBar.svelte";
  import ManaPoolSummary from "./hud/ManaPoolSummary.svelte";
  import type { GameObject } from "../lib/engine/types";

  /**
   * The table — layout grammar ported from GameBoard.tsx / OpponentSeatPane.tsx
   * / PlayerArea.tsx: opponent seat pane on top (seat header, hand peek, zone
   * rail top-right, lane tint in the seat color), stack rail on the right,
   * your rows below, bottom bar with the zone cluster left, life HUD + hand
   * center, corner action panel right.
   */

  const snapshot = $derived(game.snapshot);
  const gameState = $derived(snapshot?.state ?? null);
  const legal = $derived(snapshot?.legalResult ?? null);

  // useSeatColor's palette (hooks/useSeatColor.ts): seat order index.
  const SEAT_COLORS = ["#22D3EE", "#F43F5E", "#A78BFA", "#F59E0B", "#34D399", "#60A5FA"];
  const myColor = SEAT_COLORS[0];
  const oppColor = SEAT_COLORS[1];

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
    gameState !== null &&
      (gameState.waiting_for.type === "Priority" ||
        gameState.waiting_for.type === "DeclareAttackers" ||
        gameState.waiting_for.type === "DeclareBlockers" ||
        (gameState.waiting_for.type === "MulliganDecision" && (legal?.actions.length ?? 0) > 0)) &&
      (legal?.actions.length ?? 0) > 0,
  );
  const myTurn = $derived(gameState !== null && gameState.active_player === 0);
  const oppWindow = $derived(
    gameState !== null && gameState.waiting_for.type !== "GameOver" && !humanPriority,
  );

  // Overlay reserves — React measures the action rail and writes
  // `--corner-hand-reserve` (rail + 1rem gap); the piles reserve equals the
  // pile cluster's outer width (3 piles + gaps + p-3). The hand row reads
  // both so the fan never runs under either overlay.
  // bind:this refs — $state so the reserve effect re-runs once the
  // elements are bound on mount (and the checker sees the reactivity).
  let railEl = $state<HTMLElement | undefined>(undefined);
  let cornerEl = $state<HTMLElement | undefined>(undefined);
  let centerEl = $state<HTMLElement | undefined>(undefined);

  $effect(() => {
    if (!railEl || !cornerEl || !centerEl) return;
    const rail = railEl;
    const corner = cornerEl;
    const target = centerEl;
    const apply = () => {
      target.style.setProperty(
        "--hand-piles-reserve",
        `${Math.ceil(rail.getBoundingClientRect().width)}px`,
      );
      target.style.setProperty(
        "--corner-hand-reserve",
        `${Math.ceil(corner.getBoundingClientRect().width) + 16}px`,
      );
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(rail);
    ro.observe(corner);
    return () => ro.disconnect();
  });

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

  const status = $derived(gameState ? waitingLabel(gameState) : "");
</script>

  {#if gameState && snapshot}
  <div class="table" class:log-open={game.logOpen}>
    <!-- BoardBackground (BattlefieldBackground.tsx): arena art / plain color,
         resolved from the shared phase-preferences record. -->
    <BattlefieldBackground gameState={gameState} playerId={0} />
    <!-- Priority wash (state-light): emerald rises for you, rose for them. -->
    <div
      class="state-light"
      class:lit={humanPriority || oppWindow}
      data-tone={humanPriority ? "emerald" : "rose"}
    ></div>

    <!-- Turn / phase chip -->
    <header class="top-chip">
      <span class="turn">Turn {gameState.turn_number}</span>
      <span class="sep">·</span>
      <span class="phase">{gameState.phase}</span>
      <span class="sep">·</span>
      <span class="status" class:mine={humanPriority}>{status}</span>
    </header>

    <!-- ══ Opponent seat pane (OpponentSeatPane.tsx grammar) ══ -->
    <section
      class="opp-pane"
      class:turn-active={oppWindow}
      style:--seat={oppColor}
      style:border-color={oppWindow ? "rgba(253,164,175,0.7)" : `${oppColor}55`}
      style:background={oppWindow ? "rgba(69,10,25,0.3)" : "rgba(2,6,23,0.42)"}
      style:box-shadow={oppWindow
        ? `inset 0 0 34px 6px ${oppColor}40, inset 0 -18px 28px rgba(0,0,0,0.35)`
        : `inset 0 0 0 1px ${oppColor}22, inset 0 -18px 28px rgba(0,0,0,0.35), 0 0 18px ${oppColor}12`}
    >
      <!-- Lane tint + accent strip -->
      <div
        class="lane-tint"
        style:background="linear-gradient(180deg, {oppColor}24 0%, {oppColor}0f 38%, transparent 100%)"
      ></div>
      <div class="lane-accent" style:background-color={oppColor}></div>

      <!-- Seat header (OpponentSeatHeader.tsx): full-width bar, centered
           identity (avatar · name · life), seat-color top border — with the
           turn plate fill (hud/turnPlate.ts) while the opponent's window is
           open. -->
      <div
        class="seat-header"
        data-player-hud="1"
        class:turn-fill={oppWindow}
        style:--seat={oppColor}
        style:border-top-color="{oppColor}aa"
        style:background={oppWindow
          ? `color-mix(in srgb, ${oppColor} 22%, #06101c)`
          : "rgba(2, 6, 23, 0.64)"}
        style:box-shadow={oppWindow
          ? `inset 0 -3px 0 ${oppColor}, inset 0 0 20px ${oppColor}44`
          : "none"}
        style:color={oppWindow ? "#f8fafc" : undefined}
      >
        <span class="avatar" style:border-color="{oppColor}cc" style:background="{oppColor}44">
          O
        </span>
        <span class="seat-name" style:color={oppWindow ? "#f8fafc" : oppColor}>Opponent</span>
        <span class="life">{gameState.players[1]?.life ?? "—"}</span>
        {#if (gameState.players[1]?.poison_counters ?? 0) > 0}
          <span class="poison">☠ {gameState.players[1].poison_counters}</span>
        {/if}
        {#if (gameState.players[1]?.mana_pool.mana.length ?? 0) > 0}
          <div class="mana-line">
            <ManaPoolSummary playerId={1} size="sm" />
          </div>
        {/if}
      </div>

      <!-- Waiting reason chip (top-left under header) -->
      {#if oppWindow}
        <div class="waiting-chip">
          <span class="dot"></span>
          <span class="truncate">{game.aiPending ? "Thinking…" : status}</span>
        </div>
      {/if}

      <!-- Hand peek, dead-center under the header -->
      <div class="opp-fan" aria-label="Opponent hand">
        {#each gameState.players[1]?.hand ?? [] as id (id)}
          <div class="fan-back"></div>
        {/each}
      </div>

      <!-- Zone rail top-right (Exile / Library / Graveyard minis) -->
      <div class="opp-rail">
        <ZoneRail state={gameState} player={1} size="mini" />
      </div>

      <!-- Opponent battlefield -->
      <div class="opp-board">
        <BattlefieldView state={gameState} side="theirs" {actionFor} {oncard} />
      </div>
    </section>

    <!-- CombatLine.tsx — midfield line: faint slate at rest, pulsing red
         during combat phases, ignition flash on entry. -->
    <CombatLine phase={gameState.phase} />

    <!-- Stack rail (right) -->
    <aside class="stack-rail">
      <StackZone state={gameState} />
    </aside>

    <!-- Your battlefield (creatures row; lands/support flank the HUD below,
         PlayerArea's middle-row grammar) -->
    <div class="my-board">
      <BattlefieldView state={gameState} side="mine" {actionFor} {oncard} show="creatures" />
    </div>

    <!-- ══ Bottom bar: lands flush-left + overlays (piles left, corner right) ══ -->
    <footer class="bottom-bar">
      <!-- React GamePage `playerPiles`: absolute left-0 bottom-0 overlay —
           the three-pile cluster docks at the board's left edge below the
           lands row instead of taking a grid column. -->
      <div class="my-rail" bind:this={railEl}>
        <ZoneRail state={gameState} player={0} size="lg" />
      </div>

      <div class="center" bind:this={centerEl}>
        <!-- PlayerArea middle row: lands cell (left) — HUD — support cell
             (right); with the rail/corner as overlays the row spans the full
             bar width, so the lands hug x≈0 like React. -->
        <div class="mid-row">
        <div class="mid-cell lands-cell">
          <BattlefieldView state={gameState} side="mine" {actionFor} {oncard} show="lands" />
        </div>
        <!-- Player HUD root (PlayerHud.tsx): the phase-stop row floats above
             the plate, mirroring the React hud-phase-row overlay. -->
        <div class="hud-root" data-player-hud="0">
          <div class="phase-row" data-testid="hud-phase-row">
            <div class="phase-groups" data-testid="hud-phase-groups">
              <PhaseStopBar group="left" />
              <PhaseStopBar group="combat" />
              <PhaseStopBar group="right" />
            </div>
          </div>

          <!-- Life HUD (PlayerArea's HUD overlay): label + big total, seat tint.
               Turn plate (hud/turnPlate.ts): seat-tinted fill + inset seat ring
               while this seat owns the turn. -->
          <div
            class="life-hud"
            class:turn-active={myTurn}
            style:--seat={myColor}
            style:border-color={myTurn ? "rgba(110,231,183,0.7)" : `${myColor}55`}
            style:background={myTurn
              ? `color-mix(in srgb, ${myColor} 22%, #06101c)`
              : "rgba(11,16,32,0.92)"}
            style:box-shadow={myTurn
              ? `inset 0 0 0 1px ${myColor}99, inset 0 0 10px ${myColor}33, 0 12px 32px rgba(0,0,0,0.26)`
              : `inset 0 -14px 24px rgba(0,0,0,0.35), 0 12px 32px rgba(0,0,0,0.26)`}
            style:color={myTurn ? "#f8fafc" : undefined}
          >
            <span class="hud-icons" aria-hidden="true">
              <span class="hud-icon">⏸</span>
              <span class="hud-icon">⚙</span>
              <span class="hud-icon">🔊</span>
            </span>
            <span class="seat-name">Player 1</span>
            <span class="life">{gameState.players[0]?.life ?? "—"}</span>
            {#if (gameState.players[0]?.poison_counters ?? 0) > 0}
              <span class="poison">☠ {gameState.players[0].poison_counters}</span>
            {/if}
            {#if (gameState.players[0]?.mana_pool.mana.length ?? 0) > 0}
              <div class="mana-line">
                <ManaPoolSummary playerId={0} />
              </div>
            {/if}
          </div>
        </div>
        <div class="mid-cell support-cell">
          <BattlefieldView state={gameState} side="mine" {actionFor} {oncard} show="support" />
        </div>
        </div>
        <!-- React playerHandRow: the fan centers inside the bar padded by
             `--hand-piles-reserve` (left, clears the pile overlay) and
             `--corner-hand-reserve` (right, clears the action rail). -->
        <div class="player-hand-row">
          <Hand state={gameState} player={0} {playableIds} oncard={onHandCard} />
        </div>
      </div>

      <!-- React `actionRail`: fixed bottom-right overlay (z-30). -->
      <div class="corner" bind:this={cornerEl}>
        <!-- Full-control affordance from the action dock -->
        <div class="full-control" title="Full control mode (not yet migrated)">
          <span class="fc-dot"></span>
          Full control off
        </div>
        <DecisionPanel {snapshot} />
      </div>
    </footer>

    <!-- Log drawer — opened only through the game menu (React has no LOG
         pill; GameLogPanel carries its own × close). -->
    <div class="log-dock" class:open={game.logOpen}>
      {#if game.logOpen}
        <div class="log-head">
          <button
            type="button"
            class="log-close"
            aria-label="Close log"
            onclick={() => game.toggleLog()}>×</button
          >
        </div>
        <div class="log-body">
          <LogPanel entries={game.log} />
        </div>
      {/if}
    </div>

    <!-- GameMenu (chrome/GameMenu.tsx): fixed top-left round launcher. -->
    <GameMenu />
    <PreferencesModal />

    <GameOverOverlay {snapshot} />

    <!-- Combat arrow overlays (portals to body in React; fixed here). -->
    <AttackTargetLines />
    <BlockAssignmentLines />
  </div>
{:else}
  <div class="loading">Loading table…</div>
{/if}

<style>
  .table {
    position: fixed;
    inset: 0;
    /* clip, not hidden: state-light bleeds past every edge (-10%/-8%), and
       overflow:hidden makes that bleed *scrollable* — focusing a control near
       the right edge (blocker buttons) then scroll-anchors the whole table
       left by up to ~160px. clip keeps the identical crop with no scroll box. */
    overflow: clip;
    display: flex;
    flex-direction: column;
    /* GamePage root is bg-gray-950; the arena layer (BattlefieldBackground)
       paints over it exactly like React. */
    background: #030712;
    font-size: 13px;
  }

  /* ── State wash ──────────────────────────────────────────────────── */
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
    border: 1px solid var(--color-hairline, rgba(255, 255, 255, 0.1));
    border-radius: 9999px;
    padding: 5px 16px;
    backdrop-filter: blur(6px);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26);
    white-space: nowrap;
    max-width: min(60vw, 560px);
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .turn {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .phase {
    color: var(--color-ember-soft, #fcd34d);
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-weight: 600;
  }

  .sep {
    color: var(--color-fg-faint, #475569);
  }

  .status {
    color: var(--color-fg-muted, #94a3b8);
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .status.mine {
    color: var(--color-jade-text, #a7f3d0);
    font-weight: 600;
  }

  /* ── Opponent seat pane ──────────────────────────────────────────── */
  .opp-pane {
    position: relative;
    z-index: 5;
    flex: none;
    display: flex;
    flex-direction: column;
    border-width: 1px 1px 0;
    border-style: solid;
    border-radius: 0;
    /* Header bar is in-flow now (OpponentSeatHeader grammar); the fan/chip
       rails sit just below its 2.25rem band. */
    padding: 4px 8px 6px;
    min-height: 148px;
    transition:
      background-color 0.2s ease,
      border-color 0.2s ease,
      box-shadow 0.2s ease;
  }

  .lane-tint {
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0.65;
  }

  .lane-accent {
    position: absolute;
    inset-inline: 0;
    top: 0;
    height: 2px;
    opacity: 0.8;
    pointer-events: none;
  }

  /* OpponentSeatHeader.tsx root: in-flow full-width bar at the pane top. */
  .seat-header {
    position: relative;
    z-index: 10;
    width: 100%;
    height: 2.25rem;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 4px;
    background: rgba(2, 6, 23, 0.64);
    box-shadow: 0 8px 18px rgba(0, 0, 0, 0.24);
    backdrop-filter: blur(8px);
    padding: 4px 6px;
    transition:
      background-color 0.2s ease,
      box-shadow 0.2s ease,
      color 0.2s ease;
  }

  .seat-header.turn-fill {
    border-top-color: transparent;
  }

  .avatar {
    width: 1.75rem;
    height: 1.75rem;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border: 1px solid;
    border-radius: 6px;
    background: #020617;
    color: #fff;
    font-weight: 700;
    font-size: 11px;
  }

  .seat-name {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.16em;
    color: var(--color-fg-muted, #94a3b8);
    font-weight: 700;
    max-width: 11rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .life {
    font-size: 22px;
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }

  .poison {
    color: #86efac;
    font-size: 12px;
    font-weight: 600;
  }

  .waiting-chip {
    position: absolute;
    top: 44px;
    left: 8px;
    z-index: 40;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 180px;
    background: rgba(251, 191, 36, 0.16);
    padding: 2px 8px;
    border-radius: 9999px;
    font-size: 10px;
    font-weight: 600;
    color: #fef3c7;
    box-shadow: 0 0 0 1px rgba(252, 211, 77, 0.3);
  }

  .waiting-chip .dot {
    width: 6px;
    height: 6px;
    flex: none;
    border-radius: 50%;
    background: #fcd34d;
    animation: pulse 1.4s ease-in-out infinite;
  }

  .waiting-chip .truncate {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @keyframes pulse {
    50% {
      opacity: 0.35;
    }
  }

  .opp-fan {
    position: absolute;
    top: 44px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 40;
    display: flex;
    justify-content: center;
    pointer-events: none;
    min-height: 44px;
  }

  .fan-back {
    width: 34px;
    height: 48px;
    border-radius: 4px;
    border: 1px solid rgba(0, 0, 0, 0.7);
    background:
      url("https://backs.scryfall.io/normal/0/a/0aeebaf5-8c7d-4636-9e82-8c27447861f7.jpg")
        center / cover no-repeat,
      #2b1a10;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
  }

  .fan-back + .fan-back {
    margin-left: -16px;
  }

  .opp-rail {
    position: absolute;
    top: 44px;
    right: 8px;
    z-index: 40;
  }

  .opp-board {
    position: relative;
    z-index: 10;
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding-top: 18px;
  }

  /* ── Your board ──────────────────────────────────────────────────── */
  .my-board {
    position: relative;
    z-index: 4;
    flex: 1;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 6px 12px 0;
    min-height: 0;
  }

  /* Vestigial host for StackZone: the panel anchors itself (fixed) like
     React's DraggableWidget, so this box must not swallow board clicks. */
  .stack-rail {
    position: absolute;
    right: 10px;
    top: 30%;
    width: 216px;
    z-index: 8;
    pointer-events: none;
  }

  /* ── Bottom bar ──────────────────────────────────────────────────── */
  /* React's player row: one full-width column (the hand row), with the pile
     cluster and the action rail as absolute overlays pinned to the left and
     right edges — no grid tracks, so the lands row reaches x≈0. */
  .bottom-bar {
    position: relative;
    z-index: 6;
    display: block;
    padding: 0 12px 8px;
    --hand-piles-reserve: 0px;
    --corner-hand-reserve: 0px;
  }

  /* React playerPiles: `absolute left-0 top-0 bottom-0 … justify-end p-1
     lg:p-3` inside the board grid — bottom-left overlay, 12px inset. */
  .my-rail {
    position: absolute;
    left: 0;
    bottom: 0;
    z-index: 10;
    padding: 12px;
  }

  .center {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    width: 100%;
    min-width: 0;
  }

  /* PlayerArea middle row: lands hug the left edge of the cell, support the
     right; the HUD plate sits centered between them. */
  .mid-row {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    width: 100%;
    gap: 12px;
    min-width: 0;
  }

  /* React playerHandRow: centered fan padded by the two overlay reserves. */
  .player-hand-row {
    width: 100%;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding-left: var(--hand-piles-reserve);
    padding-right: var(--corner-hand-reserve);
  }

  .mid-cell {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    align-items: flex-end;
  }

  .lands-cell {
    justify-content: flex-start;
  }

  .support-cell {
    justify-content: flex-end;
  }

  /* PlayerHud root: relative so the phase row can float above the plate. */
  .hud-root {
    position: relative;
    z-index: 20;
    display: inline-flex;
    flex-direction: row;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: center;
  }

  /* hud-phase-row: the three phase-stop groups above the plate (≥lg). */
  .phase-row {
    position: absolute;
    bottom: 100%;
    left: 50%;
    transform: translateX(-50%);
    z-index: 30;
    margin-bottom: 4px;
    display: none;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }

  @media (min-width: 1024px) {
    .phase-row {
      display: flex;
    }
  }

  .phase-groups {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  /* Life HUD — label + total over a seat-tinted glass pill. */
  .life-hud {
    position: relative;
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
    border: 1px solid;
    border-radius: 12px;
    padding: 14px 22px 6px;
    box-shadow:
      inset 0 -14px 24px rgba(0, 0, 0, 0.35),
      0 12px 32px rgba(0, 0, 0, 0.26);
    backdrop-filter: blur(6px);
    transition:
      background-color 0.2s ease,
      border-color 0.2s ease,
      box-shadow 0.2s ease;
  }

  .life-hud.turn-active {
    box-shadow:
      inset 0 0 30px 5px rgba(52, 211, 153, 0.28),
      inset 0 -14px 24px rgba(0, 0, 0, 0.35),
      0 12px 32px rgba(0, 0, 0, 0.26);
  }

  .hud-icons {
    position: absolute;
    top: -11px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: 4px;
  }

  .hud-icon {
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    font-size: 10px;
    background: rgba(11, 16, 32, 0.92);
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 6px;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
  }

  .life-hud .life {
    font-size: 34px;
  }

  /* Mana pills take their own line under the life row (HudPlate children). */
  .mana-line {
    flex-basis: 100%;
    display: flex;
    justify-content: center;
    margin-top: -4px;
  }

  .seat-header .mana-line {
    margin-top: -2px;
  }

  /* React actionRail: fixed bottom-right overlay (z-30), content-width. */
  .corner {
    position: absolute;
    right: 12px;
    bottom: 8px;
    z-index: 30;
    width: auto;
    max-width: 300px;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }

  .full-control {
    align-self: flex-end;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--color-fg-muted, #94a3b8);
    background: rgba(11, 16, 32, 0.88);
    border: 1px solid var(--color-hairline, rgba(255, 255, 255, 0.1));
    border-radius: 9999px;
    padding: 4px 12px;
    backdrop-filter: blur(6px);
    cursor: default;
  }

  .fc-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #64748b;
    box-shadow: 0 0 6px rgba(100, 116, 139, 0.8);
  }

  /* ── Log dock ────────────────────────────────────────────────────── */
  .log-dock {
    display: none;
    position: absolute;
    right: 10px;
    z-index: 12;
    flex-direction: column;
    gap: 6px;
  }

  .log-dock.open {
    display: flex;
    top: 52px;
    bottom: 12px;
    width: 300px;
  }

  /* GameLogPanel's header close (× sits top-right of the panel). */
  .log-head {
    display: flex;
    justify-content: flex-end;
    min-height: 22px;
  }

  .log-close {
    min-height: 22px;
    min-width: 22px;
    border-radius: 4px;
    font-size: 14px;
    line-height: 1;
    color: #9ca3af;
    background: transparent;
    border: none;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;
  }

  .log-close:hover {
    background: rgba(31, 41, 55, 0.9);
    color: #e5e7eb;
  }

  .log-body {
    flex: 1;
    min-height: 0;
    display: flex;
  }

  .log-body :global(.log) {
    flex: 1;
  }

  .table.log-open .stack-rail {
    opacity: 0.35;
    transition: opacity 0.2s ease;
  }

  .loading {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    color: var(--color-fg-muted, #94a3b8);
    background: var(--bg-app);
  }

  @media (max-width: 1023px) {
    .stack-rail {
      display: none;
    }

    .log-dock.open {
      width: min(300px, 86vw);
    }
  }
</style>