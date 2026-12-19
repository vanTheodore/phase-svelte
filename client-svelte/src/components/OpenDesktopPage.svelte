<script lang="ts">
  /**
   * `/open-desktop?to=<phase://open?…>` (port of `pages/OpenDesktopPage.tsx`):
   * the https target of the bot's "Open in desktop app" button (Discord link
   * buttons must be http(s)). It hands `to` to the OS once; the shell validates
   * it again, so this page only refuses anything outside the `phase://open?`
   * grammar.
   *
   * With no desktop app installed, what happens is browser-specific and not
   * controllable from here: some browsers ignore the unknown scheme and leave
   * this page (and its fallbacks) visible, others show their own error page,
   * and the user must go Back to reach the fallbacks. The hand-off therefore
   * assigns rather than replaces, so this page's history entry survives for
   * that Back.
   *
   * Before handing off, the page marks its own history entry (`desktopHandOff`
   * in the entry state). Entry state survives both a Back that reloads the
   * document and an in-app Back, so an entry that already handed off never
   * does so automatically again and cannot loop back to the error page; the
   * "Open desktop app" link remains the manual retry.
   */
  import * as m from "../lib/paraglide/messages.js";
  import { router } from "../lib/router.svelte";
  import { menuButtonClass } from "../lib/ui/menuButtonClass";
  import { GITHUB_URL, social } from "../lib/services/socialLinks";
  import MenuPanel from "./menu/MenuPanel.svelte";

  /** The only `to` this page hands to the browser: the desktop shell's link grammar. */
  const DESKTOP_LINK_PREFIX = "phase://open?";
  /** The only in-app route the browser fallback may enter (the bot-link arrival). */
  const MULTIPLAYER_PREFIX = "/multiplayer?";
  const DESKTOP_DOWNLOAD_URL = `${GITHUB_URL}/releases/latest`;

  const to = $derived(router.params.get("to"));
  const desktopLink = $derived(to?.startsWith(DESKTOP_LINK_PREFIX) ? to : null);
  const webPath = $derived(
    desktopLink === null ? null : new URL(desktopLink).searchParams.get("path"),
  );
  const browserPath = $derived(webPath?.startsWith(MULTIPLAYER_PREFIX) ? webPath : null);

  $effect(() => {
    if (desktopLink === null) return;
    if (router.historyState?.desktopHandOff === true) return;
    router.navigate(router.path + router.search, {
      replace: true,
      state: { ...(router.historyState ?? {}), desktopHandOff: true },
    });
    window.location.assign(desktopLink);
  });
</script>

<div class="menu-scene relative flex min-h-screen flex-col items-center justify-center px-4">
  <MenuPanel className="flex w-full max-w-md flex-col gap-4">
    {#if desktopLink === null}
      <p class="text-sm text-red-300">{m.openDesktop_invalid()}</p>
    {:else}
      <h1 class="text-xl font-semibold text-white">{m.openDesktop_title()}</h1>
      <!-- A user-gesture retry for when the browser's "open app" prompt was dismissed. -->
      <a href={desktopLink} class={menuButtonClass({ tone: "emerald", size: "sm" })}>
        {m.openDesktop_openApp()}
      </a>
      {#if browserPath !== null}
        <a
          href={browserPath}
          onclick={(e) => {
            e.preventDefault();
            router.navigate(browserPath);
          }}
          class={menuButtonClass({ tone: "neutral", size: "sm" })}
        >
          {m.openDesktop_continueInBrowser()}
        </a>
      {/if}
    {/if}
    <a
      href={DESKTOP_DOWNLOAD_URL}
      onclick={social(DESKTOP_DOWNLOAD_URL)}
      class={menuButtonClass({ tone: "neutral", size: "sm", ghost: true })}
    >
      {m.openDesktop_getDesktopApp()}
    </a>
  </MenuPanel>
</div>
