<script lang="ts">
  import { game } from "../lib/store/game.svelte";
</script>

<div class="menu-scene">
  <!-- The shell's haze + sigils, straight from the React menu scene. -->
  <div class="sigil sigil-left"></div>
  <div class="sigil sigil-right"></div>
  <div class="haze"></div>

  <div class="preview-badge">Svelte port · preview</div>

  <main class="dashboard">
    <!-- Masthead wordmark -->
    <img class="wordmark" src="/wordmark.webp" alt="phase.rs" draggable="false" />

    <!-- Resume / primary action card (ember tone, logo watermark) -->
    <section class="resume-card">
      <div class="resume-glow"></div>
      <img class="watermark" src="/logo_only.webp" alt="" aria-hidden="true" draggable="false" />
      <div class="resume-body">
        <div class="section-label">Play</div>
        <div class="resume-title font-display">vs AI · Standard</div>
        <div class="resume-meta">
          <span class="chip">Demo engine</span>
          <span>Full turn · combat · stack loop</span>
        </div>
        <button class="cta" disabled={game.busy} onclick={() => game.start()}>
          {game.busy ? "Starting…" : "Start game"}
        </button>
      </div>
    </section>

    <!-- Gated tiles -->
    <div class="tiles">
      <button class="tile arcane" disabled title="Port not yet migrated">
        <div class="tile-icon">⚔</div>
        <div class="tile-title font-display">Play vs AI</div>
        <div class="tile-desc">Engine parity with the React client — coming when the WASM engine lands</div>
      </button>
      <button class="tile jade" disabled title="Port not yet migrated">
        <div class="tile-icon">🌐</div>
        <div class="tile-title font-display">Online</div>
        <div class="tile-desc">Multiplayer lobbies · p2p · server matches</div>
      </button>
      <button class="tile ember" disabled title="Port not yet migrated">
        <div class="tile-icon">🎴</div>
        <div class="tile-title font-display">Draft</div>
        <div class="tile-desc">Sealed & booster draft pods</div>
      </button>
      <button class="tile stone" disabled title="Port not yet migrated">
        <div class="tile-icon">🔨</div>
        <div class="tile-title font-display">Deck builder</div>
        <div class="tile-desc">Collection, legality gates, printings</div>
      </button>
    </div>

    <!-- Alpha note in the React client's ember tones -->
    <div class="alpha">
      <span class="alpha-label">Svelte port</span>
      Foundation is in: engine adapter, runes store, table UI. WASM wiring and
      the remaining pages follow.
    </div>

    <p class="disclaimer">
      Built on the Phase codebase — the React client in <code>client/</code> stays
      untouched while this port reaches parity.
    </p>

    <p class="signoff">made with ❤️ by matt evans :: 2026</p>
  </main>
</div>

<style>
  .menu-scene {
    position: relative;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--bg-app);
  }

  .haze {
    position: absolute;
    inset: auto 0 0;
    height: 42vh;
    pointer-events: none;
    background: linear-gradient(
      180deg,
      transparent 0%,
      rgba(5, 8, 18, 0.4) 55%,
      rgba(3, 5, 12, 0.82) 100%
    );
  }

  .sigil {
    position: absolute;
    top: 12%;
    width: 32rem;
    height: 32rem;
    border-radius: 9999px;
    pointer-events: none;
    opacity: 0.18;
    background:
      radial-gradient(circle, transparent 58%, rgba(255, 255, 255, 0.08) 59%, transparent 61%),
      radial-gradient(circle, transparent 70%, rgba(255, 255, 255, 0.05) 71%, transparent 73%);
  }

  .sigil-left {
    left: -12rem;
    transform: rotate(18deg);
  }

  .sigil-right {
    right: -12rem;
    transform: rotate(-18deg);
  }

  .preview-badge {
    position: absolute;
    top: 14px;
    right: 16px;
    z-index: 5;
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: var(--color-arcane-text);
    background: rgba(14, 116, 144, 0.25);
    border: 1px solid rgba(56, 189, 248, 0.35);
    border-radius: 9999px;
    padding: 5px 12px;
    backdrop-filter: blur(6px);
  }

  .dashboard {
    position: relative;
    z-index: 2;
    width: 100%;
    max-width: 1060px;
    margin: 0 auto;
    padding: 46px 28px 40px;
    display: flex;
    flex-direction: column;
    gap: 22px;
  }

  .wordmark {
    width: min(340px, 70%);
    height: auto;
    align-self: center;
    filter: drop-shadow(0 6px 24px rgba(0, 0, 0, 0.55));
    margin-bottom: 4px;
  }

  /* Primary action card */
  .resume-card {
    position: relative;
    overflow: hidden;
    border-radius: var(--radius-card);
    border: 1px solid rgba(245, 158, 11, 0.25);
    background: var(--surface-card);
    padding: 22px 24px;
    box-shadow: var(--shadow-panel);
    transition:
      transform 0.15s ease,
      border-color 0.15s ease;
  }

  .resume-card:hover {
    transform: translateY(-3px);
    border-color: rgba(245, 158, 11, 0.45);
  }

  .resume-glow {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(
      130% 120% at 92% 0%,
      rgba(180, 83, 30, 0.28),
      transparent 46%
    );
  }

  .watermark {
    position: absolute;
    right: -40px;
    top: 50%;
    width: 176px;
    transform: translateY(-50%) rotate(-6deg);
    opacity: 0.06;
    filter: grayscale(1);
    pointer-events: none;
  }

  .resume-body {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: flex-start;
  }

  .resume-title {
    font-size: clamp(1.35rem, 2.4vw, 1.7rem);
    color: var(--color-fg);
  }

  .resume-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    font-size: 12px;
    color: var(--color-fg-muted);
  }

  .chip {
    border-radius: var(--radius-badge);
    border: 1px solid rgba(252, 211, 77, 0.2);
    background: rgba(245, 158, 11, 0.12);
    color: var(--color-ember-soft);
    padding: 2px 8px;
    font-weight: 500;
    font-size: 11px;
  }

  .cta {
    margin-top: 6px;
    border-radius: 9999px;
    border-color: rgba(252, 211, 77, 0.3);
    background: rgba(245, 158, 11, 0.12);
    color: var(--color-ember-text);
    font-weight: 500;
    padding: 10px 26px;
    font-size: 15px;
  }

  .cta:hover:not(:disabled) {
    border-color: rgba(252, 211, 77, 0.55);
    background: rgba(245, 158, 11, 0.2);
  }

  /* Gated tiles */
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 14px;
  }

  .tile {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    text-align: left;
    padding: 18px;
    border-radius: var(--radius-card);
    border: 1px solid var(--color-hairline);
    background: var(--surface-card);
    opacity: 0.72;
    cursor: not-allowed;
    min-height: 138px;
  }

  .tile:hover:not(:disabled) {
    transform: translateY(-3px);
  }

  .tile:disabled {
    opacity: 0.62;
  }

  .tile-icon {
    font-size: 20px;
    margin-bottom: 4px;
  }

  .tile.arcane .tile-title {
    color: var(--color-arcane-text);
  }

  .tile.jade .tile-title {
    color: var(--color-jade-text);
  }

  .tile.ember .tile-title {
    color: var(--color-ember-text);
  }

  .tile.stone .tile-title {
    color: var(--color-stone);
  }

  .tile-title {
    font-size: 1.12rem;
  }

  .tile-desc {
    font-size: 12px;
    color: var(--color-fg-muted);
    line-height: 1.5;
  }

  /* Alpha note — the React client's ember banner */
  .alpha {
    max-width: 640px;
    align-self: center;
    border-radius: var(--radius-card);
    border: 1px solid rgba(245, 158, 11, 0.2);
    background: rgba(69, 26, 3, 0.2);
    color: rgba(253, 230, 138, 0.7);
    padding: 11px 17px;
    text-align: center;
    font-size: 14px;
  }

  .alpha-label {
    font-weight: 600;
    color: rgba(252, 211, 77, 0.9);
    margin-right: 6px;
  }

  .disclaimer {
    max-width: 680px;
    align-self: center;
    text-align: center;
    font-size: 0.68rem;
    line-height: 1.55;
    color: rgba(100, 116, 139, 0.7);
    margin: 0;
  }

  .signoff {
    text-align: center;
    font-size: 11px;
    letter-spacing: 0.04em;
    color: #475569;
    margin: 0;
  }
</style>
