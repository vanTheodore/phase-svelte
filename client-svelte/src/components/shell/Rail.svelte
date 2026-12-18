<script lang="ts">
  import { game } from "../../lib/store/game.svelte";
  import { router } from "../../lib/router.svelte";

  /** Desktop navigation rail (≥820px) — port of chrome/Rail.tsx: logo → the
   *  five primary destinations, footer with What's New, Settings and the
   *  build/version chip. All class strings verbatim from the React source. */

  interface NavItem {
    key: string;
    path: string;
    label: string;
    icon: string;
  }

  // navItems.tsx (tournaments are opt-in behind a preference → off).
  const NAV_ITEMS: NavItem[] = [
    { key: "home", path: "/", label: "Home", icon: "home" },
    { key: "play", path: "/setup", label: "Play", icon: "play" },
    { key: "online", path: "/multiplayer", label: "Online", icon: "online" },
    { key: "draft", path: "/draft", label: "Draft", icon: "draft" },
    { key: "decks", path: "/my-decks", label: "Decks", icon: "decks" },
  ];

  // Match fn from navItems.tsx: exact "/" for home, prefix for the rest.
  const active = $derived.by(() => {
    if (router.path === "/") return "home";
    const item = NAV_ITEMS.find((i) => i.key !== "home" && router.path.startsWith(i.path));
    return item?.key ?? "home";
  });

  function go(item: NavItem) {
    if (item.key === "home") {
      router.navigate("/");
      return;
    }
    if (item.key === "play") {
      // /setup (GameSetupPage) is not migrated yet — keep the demo-table entry
      // the port has always used; the rail still reads 1:1 chrome.
      void game.start();
      return;
    }
    if (item.key === "draft") {
      router.navigate("/draft");
      return;
    }
    // online / decks destinations are not migrated yet — they stay visually
    // present (1:1 chrome) but inert.
  }

  function openWhatsNew() {
    game.toggleWhatsNew();
  }

  const APP_VERSION = "0.146.0";
</script>

<nav
  class="sticky top-0 z-30 hidden h-[100dvh] w-[96px] shrink-0 self-start flex-col items-center gap-2 overflow-y-auto border-r border-white/[0.08] bg-[linear-gradient(180deg,rgba(9,14,27,0.94),rgba(4,7,17,0.90))] px-2 py-[18px] shadow-[8px_0_28px_rgba(0,0,0,0.12)] backdrop-blur-xl min-[820px]:flex [@media(max-height:540px)]:gap-1 [@media(max-height:540px)]:py-2"
  aria-label="Primary navigation"
>
  <button
    type="button"
    onclick={() => {
      router.navigate("/");
      game.reset();
    }}
    class="mb-2.5 flex h-14 w-full cursor-pointer items-center justify-center rounded-[10px] border border-white/[0.08] bg-white/[0.025] p-0 transition-colors hover:border-white/[0.14] hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35 [@media(max-height:540px)]:mb-1 [@media(max-height:540px)]:h-10"
    aria-label="Home"
  >
    <img src="/logo_only.webp" alt="phase.rs" class="w-10 [@media(max-height:540px)]:w-8" />
  </button>

  <div class="flex w-full flex-col gap-1">
    {#each NAV_ITEMS as item (item.key)}
      {@const on = active === item.key}
      <button
        type="button"
        onclick={() => go(item)}
        aria-current={on ? "page" : undefined}
        class={`group relative flex flex-col items-center gap-1.5 rounded-[9px] border px-1 py-[11px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35 [@media(max-height:540px)]:gap-0.5 [@media(max-height:540px)]:py-1.5 ${
          on
            ? "border-white/[0.10] bg-white/[0.065] text-fg shadow-[inset_0_1px_rgba(255,255,255,0.05)]"
            : "border-transparent text-fg-meta hover:border-white/[0.08] hover:bg-white/[0.035] hover:text-slate-300"
        }`}
      >
        <img
          src={`/icons/sections/${item.icon}.png`}
          alt=""
          aria-hidden="true"
          draggable="false"
          class={`h-7 w-7 transition-opacity duration-150 ${on ? "opacity-100" : "opacity-50 group-hover:opacity-100"}`}
        />
        <span class="text-[10.5px] font-semibold tracking-[0.02em]">{item.label}</span>
      </button>
    {/each}
  </div>

  <div
    class="mt-auto flex w-full flex-col items-center gap-2 border-t border-white/[0.07] pt-2.5 [@media(max-height:540px)]:gap-1 [@media(max-height:540px)]:pt-1.5"
  >
    <button
      type="button"
      title="New updates available"
      onclick={openWhatsNew}
      class="relative flex w-full flex-col items-center gap-1 rounded-[9px] border border-transparent px-1 py-2 text-fg-meta transition-colors hover:border-white/[0.08] hover:bg-white/[0.035] hover:text-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35 [@media(max-height:540px)]:py-1"
    >
      <span class="relative">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="h-6 w-6 opacity-50">
          <path
            d="M12 2l1.9 5.1L19 9l-5.1 1.9L12 16l-1.9-5.1L5 9l5.1-1.9L12 2zm6 11l.95 2.55L21.5 16.5l-2.55.95L18 20l-.95-2.55L14.5 16.5l2.55-.95L18 13zM6 14l.7 1.9L8.6 16.6l-1.9.7L6 19.2l-.7-1.9L3.4 16.6l1.9-.7L6 14z"
          />
        </svg>
        {#if game.hasChangelogUnread}
          <span class="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-[rgba(6,10,22,0.9)]">
            <span class="sr-only">New updates available</span>
          </span>
        {/if}
      </span>
      <span class="text-[10.5px] font-semibold tracking-[0.02em]">What's New</span>
    </button>

    <button
      type="button"
      class="flex w-full flex-col items-center gap-1 rounded-[9px] border border-transparent px-1 py-2 text-fg-meta transition-colors hover:border-white/[0.08] hover:bg-white/[0.035] hover:text-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35 [@media(max-height:540px)]:py-1"
    >
      <img
        src="/icons/sections/settings.png"
        alt=""
        aria-hidden="true"
        draggable="false"
        class="h-6 w-6 opacity-50"
      />
      <span class="text-[10.5px] font-semibold tracking-[0.02em]">Settings</span>
    </button>

    <!-- BuildBadge compact: version + refresh affordance (rail width). -->
    <div class="[@media(max-height:540px)]:hidden">
      <div class="flex flex-col items-center gap-0.5">
        <button
          type="button"
          title={"v" + APP_VERSION}
          class="inline-flex flex-col items-center gap-0.5 font-mono text-[10.5px] leading-none text-slate-400 transition-colors hover:text-white"
        >
          <span class="inline-flex items-center gap-1">
            <span>v{APP_VERSION}</span>
            <span class="text-[11px] text-slate-500" aria-hidden="true">↻</span>
          </span>
        </button>
      </div>
    </div>
  </div>
</nav>
