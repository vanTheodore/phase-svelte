<script lang="ts">
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * VolumeControl.tsx — the `variant="game"` face: hover-expanding mute +
   * volume slider. The web port has no audio pipeline, so the state is
   * local chrome only (same visuals, same accessible names).
   */

  let expanded = $state(false);
  let masterMuted = $state(false);
  let masterVolume = $state(80);

  const actionLabel = $derived(masterMuted ? m.vol_unmute() : m.vol_mute());
  const sliderValue = $derived(masterMuted ? 0 : masterVolume);
  const sliderLabel = $derived(`${masterMuted ? 0 : masterVolume}%`);
</script>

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
    {#if masterMuted}
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4"
        ><path
          d="M9.547 3.062A.75.75 0 0 1 10.5 3.75v12.5a.75.75 0 0 1-1.264.546L5.203 13H2.667a.75.75 0 0 1-.7-.48A6.985 6.985 0 0 1 1.5 10c0-.887.165-1.737.468-2.52a.75.75 0 0 1 .7-.48h2.535l4.033-3.796a.75.75 0 0 1 .811-.142ZM13.28 7.22a.75.75 0 1 0-1.06 1.06L13.94 10l-1.72 1.72a.75.75 0 0 0 1.06 1.06L15 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L16.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L15 8.94l-1.72-1.72Z"
        /></svg
      >
    {:else}
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4"
        ><path
          d="M10.5 3.75a.75.75 0 0 0-1.264-.546L5.203 7H2.667a.75.75 0 0 0-.7.48A6.985 6.985 0 0 0 1.5 10c0 .887.165 1.737.468 2.52.111.29.39.48.7.48h2.535l4.033 3.796A.75.75 0 0 0 10.5 16.25V3.75ZM13.38 7.879a.75.75 0 0 1 1.06 0A4.983 4.983 0 0 1 15.75 11a4.983 4.983 0 0 1-1.31 3.121.75.75 0 1 1-1.06-1.06A3.483 3.483 0 0 0 14.25 11c0-.92-.355-1.758-.94-2.381a.75.75 0 0 1 .07-1.06Z"
        /></svg
      >
    {/if}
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
