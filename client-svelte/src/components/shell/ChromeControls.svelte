<script lang="ts">
  /** The app's persistent control cluster — port of chrome/ChromeControls.tsx:
   *  volume, account, language + settings (upper-right) and fullscreen
   *  (lower-right), on the exact chrome button grammar from buttonStyles.ts.
   *  Fullscreen is live; the rest carry their titles for the migrated build. */

  const CHROME_BTN =
    "border border-solid font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 inline-flex items-center justify-center border-white/12 bg-slate-950/80 text-white/78 hover:border-white/20 hover:bg-slate-900 hover:text-white phone-hit touch-phone:relative min-h-9 h-9 min-w-9 px-1.5 py-0 rounded-[8px] text-sm";

  /** AccountControl's build-time gate: no Supabase config in this bundle, so
   *  the control never mounts (React's `isSupabaseConfigured()` is the same
   *  constant `false` for this build). */
  const isSupabaseConfigured = false;

  let muted = $state(false);
  let fullscreen = $state(false);

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen();
    }
  }

  document.addEventListener("fullscreenchange", () => {
    fullscreen = Boolean(document.fullscreenElement);
  });
</script>

<!-- Account + Volume + Settings — upper-right. -->
<div class="fixed right-4 top-[calc(env(safe-area-inset-top)+1rem)] z-40 flex gap-2">
  <button
    type="button"
    class={CHROME_BTN}
    aria-label={muted ? "Unmute" : "Mute"}
    title={muted ? "Unmute" : "Mute"}
    onclick={() => (muted = !muted)}
  >
    {#if muted}
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-5 h-5">
        <path
          d="M9.547 3.062A.75.75 0 0 1 10.5 3.75v12.5a.75.75 0 0 1-1.264.546L5.203 13H2.667a.75.75 0 0 1-.7-.48A6.985 6.985 0 0 1 1.5 10c0-.887.165-1.737.468-2.52a.75.75 0 0 1 .7-.48h2.535l4.033-3.796a.75.75 0 0 1 .811-.142ZM13.28 7.22a.75.75 0 1 0-1.06 1.06L13.94 10l-1.72 1.72a.75.75 0 0 0 1.06 1.06L15 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L16.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L15 8.94l-1.72-1.72Z"
        />
      </svg>
    {:else}
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-5 h-5">
        <path
          d="M10.5 3.75a.75.75 0 0 0-1.264-.546L5.203 7H2.667a.75.75 0 0 0-.7.48A6.985 6.985 0 0 0 1.5 10c0 .887.165 1.737.468 2.52.111.29.39.48.7.48h2.535l4.033 3.796A.75.75 0 0 0 10.5 16.25V3.75ZM13.38 7.879a.75.75 0 0 1 1.06 0A4.983 4.983 0 0 1 15.75 11a4.983 4.983 0 0 1-1.31 3.121.75.75 0 1 1-1.06-1.06A3.483 3.483 0 0 0 14.25 11c0-.92-.355-1.758-.94-2.381a.75.75 0 0 1 .07-1.06Z"
        />
      </svg>
    {/if}
  </button>

  <!-- AccountControl's hard build-time gate (isSupabaseConfigured): with no
       Supabase config baked into the bundle the control is never mounted —
       matching the React build this port replicates. Flips on with the cloud
       sync increment. -->
  {#if isSupabaseConfigured}
    <button type="button" class={CHROME_BTN} aria-label="Account" title="Account">
      <!-- Heroicons cloud (AccountControl's offline-capable glyph). -->
      <svg viewBox="0 0 24 24" fill="currentColor" class="w-5 h-5" aria-hidden="true">
        <path
          fill-rule="evenodd"
          d="M2.25 15a4.5 4.5 0 0 0 4.5 4.5H18a3.75 3.75 0 0 0 1.332-7.257 3 3 0 0 0-3.758-3.848 5.25 5.25 0 0 0-10.233 2.33A4.502 4.502 0 0 0 2.25 15Z"
          clip-rule="evenodd"
        />
      </svg>
    </button>
  {/if}

  <button
    type="button"
    class="{CHROME_BTN} text-white/46 hover:text-white/72"
    aria-label="EN — language settings"
    title="EN — language settings"
  >
    <!-- LanguageFlag lng="en" ≈ US flag at h-3.5 w-5. -->
    <svg viewBox="0 0 20 14" class="h-3.5 w-5 rounded-sm" aria-hidden="true">
      <rect width="20" height="14" fill="#b22234" />
      <g fill="#fff">
        <rect y="1.08" width="20" height="1.08" />
        <rect y="3.23" width="20" height="1.08" />
        <rect y="5.38" width="20" height="1.08" />
        <rect y="7.54" width="20" height="1.08" />
        <rect y="9.69" width="20" height="1.08" />
        <rect y="11.85" width="20" height="1.08" />
      </g>
      <rect width="9" height="7.54" fill="#3c3b6e" />
    </svg>
  </button>

  <button
    type="button"
    class="{CHROME_BTN} text-white/46 hover:text-white/72"
    aria-label="Settings"
    title="Settings"
  >
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="h-5 w-5">
      <path
        fill-rule="evenodd"
        d="M7.84 1.804A1 1 0 0 1 8.82 1h2.36a1 1 0 0 1 .98.804l.331 1.652a6.993 6.993 0 0 1 1.929 1.115l1.598-.54a1 1 0 0 1 1.186.447l1.18 2.044a1 1 0 0 1-.205 1.251l-1.267 1.113a7.047 7.047 0 0 1 0 2.228l1.267 1.113a1 1 0 0 1 .206 1.25l-1.18 2.045a1 1 0 0 1-1.187.447l-1.598-.54a6.993 6.993 0 0 1-1.929 1.115l-.33 1.652a1 1 0 0 1-.98.804H8.82a1 1 0 0 1-.98-.804l-.331-1.652a6.993 6.993 0 0 1-1.929-1.115l-1.598.54a1 1 0 0 1-1.186-.447l-1.18-2.044a1 1 0 0 1 .205-1.251l1.267-1.114a7.05 7.05 0 0 1 0-2.227L1.821 7.773a1 1 0 0 1-.206-1.25l1.18-2.045a1 1 0 0 1 1.187-.447l1.598.54A6.992 6.992 0 0 1 7.51 3.456l.33-1.652Z"
        clip-rule="evenodd"
      />
    </svg>
  </button>
</div>

<!-- Fullscreen — lower-right, separated from the top cluster -->
<div class="fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-40">
  <button
    type="button"
    class="flex min-h-9 min-w-9 items-center justify-center rounded-[12px] border border-white/12 bg-black/18 text-white/46 backdrop-blur-sm transition-colors hover:text-white/72 cursor-pointer"
    onclick={toggleFullscreen}
    aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
    title={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
  >
    {#if fullscreen}
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-5 h-5">
        <path
          d="M3.28 2.22a.75.75 0 0 0-1.06 1.06L5.44 6.5H3.75a.75.75 0 0 0 0 1.5h3.5a.75.75 0 0 0 .75-.75v-3.5a.75.75 0 0 0-1.5 0v1.69L3.28 2.22ZM16.72 2.22a.75.75 0 0 1 1.06 1.06L14.56 6.5h1.69a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75v-3.5a.75.75 0 0 1 1.5 0v1.69l3.22-3.22ZM3.28 17.78a.75.75 0 0 1-1.06-1.06L5.44 13.5H3.75a.75.75 0 0 1 0-1.5h3.5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-1.69l-3.22 3.22ZM16.72 17.78a.75.75 0 0 0 1.06-1.06L14.56 13.5h1.69a.75.75 0 0 0 0-1.5h-3.5a.75.75 0 0 0-.75.75v3.5a.75.75 0 0 0 1.5 0v-1.69l3.22 3.22Z"
        />
      </svg>
    {:else}
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-5 h-5">
        <path
          d="M3.75 3A.75.75 0 0 0 3 3.75v2.5a.75.75 0 0 0 1.5 0V4.5h1.75a.75.75 0 0 0 0-1.5h-2.5ZM13.75 3a.75.75 0 0 0 0 1.5h1.75v1.75a.75.75 0 0 0 1.5 0v-2.5a.75.75 0 0 0-.75-.75h-2.5ZM3 13.75a.75.75 0 0 1 1.5 0v1.75h1.75a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75v-2.5ZM16.5 13.75a.75.75 0 0 0-1.5 0v1.75h-1.75a.75.75 0 0 0 0 1.5h2.5a.75.75 0 0 0 .75-.75v-2.5Z"
        />
      </svg>
    {/if}
  </button>
</div>
