<script lang="ts">
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * VolumeControl.tsx — hover-expanding mute + volume slider, both faces:
   * `variant="game"` (GameMenu: h-7 pill, 28→168px) and `variant="chrome"`
   * (ShellChrome: min-h-9 pill with border, 36→180px, flex-row-reverse so the
   * icon stays screen-right). The web port has no audio pipeline yet, so the
   * state is local chrome only (same visuals, same accessible names).
   */

  interface Props {
    variant?: "chrome" | "game";
  }

  let { variant = "game" }: Props = $props();

  let expanded = $state(false);
  let masterMuted = $state(false);
  let masterVolume = $state(80);

  const effectiveVolume = $derived(masterMuted ? 0 : masterVolume);
  const actionLabel = $derived(masterMuted ? m.vol_unmute() : m.vol_mute());
  const sliderValue = $derived(masterMuted ? 0 : masterVolume);
  const sliderLabel = $derived(`${masterMuted ? 0 : masterVolume}%`);

  const MUTE_PATHS = [
    "M9.547 3.062A.75.75 0 0 1 10.5 3.75v12.5a.75.75 0 0 1-1.264.546L5.203 13H2.667a.75.75 0 0 1-.7-.48A6.985 6.985 0 0 1 1.5 10c0 .887.165 1.737.468 2.52.111.29.39.48.7.48h2.535l4.033-3.796a.75.75 0 0 1 .811-.142ZM13.28 7.22a.75.75 0 1 0-1.06 1.06L13.94 10l-1.72 1.72a.75.75 0 0 0 1.06 1.06L15 11.06l1.72 1.72a.75.75 0 0 0 1.06-1.06L16.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L15 8.94l-1.72-1.72Z",
  ];
  const LOW_PATHS = [
    "M10.5 3.75a.75.75 0 0 0-1.264-.546L5.203 7H2.667a.75.75 0 0 0-.7.48A6.985 6.985 0 0 0 1.5 10c0 .887.165 1.737.468 2.52.111.29.39.48.7.48h2.535l4.033 3.796A.75.75 0 0 0 10.5 16.25V3.75Z",
  ];
  const HIGH_PATHS = [
    "M10.5 3.75a.75.75 0 0 0-1.264-.546L5.203 7H2.667a.75.75 0 0 0-.7.48A6.985 6.985 0 0 0 1.5 10c0 .887.165 1.737.468 2.52.111.29.39.48.7.48h2.535l4.033 3.796A.75.75 0 0 0 10.5 16.25V3.75ZM13.28 7.22a.75.75 0 1 0-1.06 1.06L13.94 10l-1.72 1.72a.75.75 0 0 0 1.06 1.06L15 11.06l1.72 1.72a.75.75 0 0 0 1.06-1.06L16.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L15 8.94l-1.72-1.72Z",
  ];
  const paths = $derived(
    masterMuted || effectiveVolume === 0 ? MUTE_PATHS : effectiveVolume < 50 ? LOW_PATHS : HIGH_PATHS,
  );
</script>

{#if variant === "game"}
  <div
    class="flex h-7 items-center overflow-hidden rounded-md bg-white/6 transition-all duration-200"
    style:width={expanded ? "168px" : "28px"}
    onmouseenter={() => (expanded = true)}
    onmouseleave={() => (expanded = false)}
    role="presentation"
  >
    <button
      type="button"
      onclick={() => (masterMuted = !masterMuted)}
      class="flex h-7 w-7 shrink-0 items-center justify-center text-gray-400 transition-colors hover:text-gray-200"
      aria-label={actionLabel}
      title={actionLabel}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4"
        >{#each paths as d (d)}<path {d} />{/each}</svg
      >
    </button>
    <div
      class="flex items-center gap-2 pr-3 transition-opacity duration-200"
      style:opacity={expanded ? "1" : "0"}
    >
      <input
        type="range"
        min="0"
        max="100"
        value={sliderValue}
        oninput={(e) => {
          masterVolume = Number(e.currentTarget.value);
          masterMuted = false;
        }}
        class="w-20 accent-cyan-500"
        aria-label={m.vol_volume()}
        tabindex={expanded ? 0 : -1}
      />
      <span class="w-8 text-right text-[10px] text-gray-400">{sliderLabel}</span>
    </div>
  </div>
{:else}
  <!-- variant === "chrome" — icon on right, slider expands leftward (pinned to
       the upper-right corner, so the icon stays at the screen edge). -->
  <div
    class="flex min-h-9 flex-row-reverse items-center overflow-hidden rounded-[8px] border border-white/12 bg-slate-950/82 transition-all duration-200"
    style:width={expanded ? "180px" : "36px"}
    onmouseenter={() => (expanded = true)}
    onmouseleave={() => (expanded = false)}
    role="presentation"
  >
    <button
      type="button"
      onclick={() => (masterMuted = !masterMuted)}
      class="flex min-h-9 min-w-9 shrink-0 items-center justify-center text-white/46 transition-colors hover:text-white/72"
      aria-label={actionLabel}
      title={actionLabel}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-5 h-5"
        >{#each paths as d (d)}<path {d} />{/each}</svg
      >
    </button>
    <div
      class="flex items-center gap-2 pl-3 transition-opacity duration-200"
      style:opacity={expanded ? "1" : "0"}
    >
      <span class="w-8 text-xs text-slate-400">{sliderLabel}</span>
      <input
        type="range"
        min="0"
        max="100"
        value={sliderValue}
        oninput={(e) => {
          masterVolume = Number(e.currentTarget.value);
          masterMuted = false;
        }}
        class="w-24 accent-cyan-500"
        aria-label={m.vol_volume()}
        tabindex={expanded ? 0 : -1}
      />
    </div>
  </div>
{/if}
