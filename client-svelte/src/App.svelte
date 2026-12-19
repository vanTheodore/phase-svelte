<script lang="ts">
  import { onMount } from "svelte";
  import { game } from "./lib/store/game.svelte";
  import SceneParticles from "./components/shell/SceneParticles.svelte";
  import Rail from "./components/shell/Rail.svelte";
  import SocialBar from "./components/shell/SocialBar.svelte";
  import ChromeControls from "./components/shell/ChromeControls.svelte";
  import { router } from "./lib/router.svelte";
  import MenuView from "./components/MenuView.svelte";
  import DraftLandingPage from "./components/DraftLandingPage.svelte";
  import GameSetupPage from "./components/setup/GameSetupPage.svelte";
  import MyDecksPage from "./components/MyDecksPage.svelte";
  import DeckBuilderPage from "./components/DeckBuilderPage.svelte";
  import OpenDesktopPage from "./components/OpenDesktopPage.svelte";
  import GameView from "./components/GameView.svelte";
  import CardPreviewDock from "./components/CardPreviewDock.svelte";
  import WhatsNewModal from "./components/WhatsNewModal.svelte";
  import { initializeFeeds } from "./lib/services/feedService";
  import { connectivity } from "./lib/store/connectivity.svelte";

  onMount(() => {
    void game.loadChangelogMeta();
  });

  // Feed bootstrap (React: useFeedInitialization in App.tsx) — auto-subscribe
  // the bundled feeds once the connectivity mode settles.
  $effect(() => {
    const allowRefresh = !connectivity.effectiveOffline;
    void initializeFeeds({ allowRefresh });
  });
</script>

<!--
  AppShell port (components/chrome/AppShell.tsx): the scene is the relative
  root, rendered once; Rail (≥820px) + sticky social top row + content column;
  ChromeControls float above. The full-screen table (/game/:id in React) lives
  outside the shell, so it swaps in wholesale while a match runs.
-->
{#if game.started}
  <GameView />
{:else if router.path === "/open-desktop"}
  <!-- Standalone route (React: outside AppShell) — the desktop hand-off page. -->
  <OpenDesktopPage />
{:else}
  <div class="menu-scene relative flex flex-col overflow-x-clip min-h-screen">
    <SceneParticles />
    <div class="menu-scene__vignette"></div>
    <div class="menu-scene__sigil menu-scene__sigil--left"></div>
    <div class="menu-scene__sigil menu-scene__sigil--right"></div>
    <div class="menu-scene__haze"></div>

    <div class="relative z-10 flex min-h-screen">
      <Rail />
      <div class="flex min-h-0 min-w-0 flex-1 flex-col">
        <!-- Sticky top chrome row (social strip + ChromeControls clearance). -->
        <div
          class="pointer-events-none sticky top-0 z-30 flex min-h-[calc(env(safe-area-inset-top)+44px)] items-center px-2 pb-1 pt-[calc(env(safe-area-inset-top)+0.5rem)] min-[820px]:min-h-[calc(env(safe-area-inset-top)+56px)] min-[820px]:px-4 min-[820px]:pt-[calc(env(safe-area-inset-top)+0.75rem)]"
        >
          <div class="pointer-events-auto"><SocialBar /></div>
        </div>

        <!-- Route switch (react-router's <Routes> under AppShell): pages not
             yet migrated render nothing, exactly like an unmatched React
             route — the shell chrome stays put while destinations land. -->
        <main class="shell-content min-h-0 min-w-0 flex-1 max-[820px]:pb-[76px]">
          {#if router.path === "/"}
            <MenuView />
          {:else if router.path === "/draft"}
            <DraftLandingPage />
          {:else if router.path === "/setup"}
            <GameSetupPage />
          {:else if router.path === "/my-decks"}
            <MyDecksPage />
          {:else if router.path === "/deck-builder"}
            <DeckBuilderPage />
          {/if}
        </main>
      </div>
    </div>

    <ChromeControls />
  </div>
{/if}

<!-- Shell-owned overlays: the side card-preview dock and the What's New dialog. -->
<CardPreviewDock />
<WhatsNewModal />
