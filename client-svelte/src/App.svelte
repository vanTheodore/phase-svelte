<script lang="ts">
  import { game } from "./lib/store/game.svelte";
  import MenuView from "./components/MenuView.svelte";
  import GameView from "./components/GameView.svelte";
</script>

{#if game.started}
  <GameView />
{:else}
  <MenuView />
{/if}
