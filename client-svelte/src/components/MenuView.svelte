<script lang="ts">
  import { game } from "../lib/store/game.svelte";
</script>

<div class="menu">
  <div class="hero">
    <h1>Phase</h1>
    <p class="tagline">Strategic card combat — now on Svelte 5</p>

    <ul class="features">
      <li>Svelte 5 runes store (<code>game.svelte.ts</code>) replacing zustand</li>
      <li>Adapter contract ported from the React client (<code>EngineAdapter</code>)</li>
      <li>Playable demo engine with full turn, combat and stack structure</li>
      <li>Rust/WASM engine slots in behind the same adapter — see <code>lib/engine/README.md</code></li>
    </ul>

    <button
      class="primary start"
      disabled={game.busy}
      onclick={() => game.start()}
    >
      {game.busy ? "Starting…" : "Start demo game"}
    </button>

    {#if game.error}
      <div class="error">{game.error}</div>
    {/if}
  </div>

  <footer>
    Port target of <code>vanTheodore/phase</code> — React client preserved in
    <code>client/</code>.
  </footer>
</div>

<style>
  .menu {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 40px;
    padding: 24px;
    background:
      radial-gradient(ellipse at 20% 10%, rgba(79, 140, 255, 0.12), transparent 50%),
      radial-gradient(ellipse at 80% 90%, rgba(63, 185, 111, 0.08), transparent 50%),
      var(--bg);
  }

  .hero {
    text-align: center;
    max-width: 560px;
  }

  h1 {
    font-size: 64px;
    letter-spacing: 0.04em;
    margin: 0;
    background: linear-gradient(120deg, #9ecbff, #e6edf3 60%, #9ff0c3);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }

  .tagline {
    color: var(--text-dim);
    font-size: 16px;
    margin-top: 4px;
  }

  .features {
    text-align: left;
    color: var(--text);
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 16px 16px 16px 34px;
    margin: 26px 0;
    line-height: 1.9;
  }

  .features code,
  footer code {
    color: #9ecbff;
    font-size: 0.92em;
  }

  .start {
    font-size: 17px;
    padding: 12px 34px;
    border-radius: 10px;
  }

  .error {
    color: var(--bad);
    margin-top: 12px;
  }

  footer {
    color: var(--text-dim);
    font-size: 12px;
  }
</style>
