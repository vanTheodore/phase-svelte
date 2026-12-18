<script lang="ts">
  import { onDestroy } from 'svelte';
  import { audioManager } from '../../../../client/src/audio/AudioManager';
  import { preferencesStore } from '../../../../client/src/stores/preferencesStoreCore';
  import { audioHealthStore } from '../../../../client/src/stores/audioHealthStoreCore';
  import i18n from '../../../../client/src/i18n/core';
  import { toReadable } from '../zustand-readable';

  let { variant = 'chrome' }: { variant?: 'chrome' | 'game' } = $props();
  const preferences = toReadable(preferencesStore);
  const health = toReadable(audioHealthStore);
  let expanded = $state(false);
  let language = $state(i18n.language);
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let root: HTMLDivElement;
  $effect(() => { const changed = (value: string) => { language = value; }; i18n.on('languageChanged', changed); return () => i18n.off('languageChanged', changed); });
  let action = $derived.by(() => { language; return i18n.t($preferences.masterMuted ? 'volume.unmute' : 'volume.mute'); });
  let volumeLabel = $derived.by(() => { language; return i18n.t('volume.volume'); });
  let unavailable = $derived.by(() => { language; return $health.unavailable ? i18n.t($health.unavailable === 'device-wedged' ? 'volume.deviceBlocked' : 'volume.mediaUnavailable') : null; });
  let effective = $derived($preferences.masterMuted ? 0 : $preferences.masterVolume);
  function show() { clearTimeout(hideTimer); expanded = true; }
  function hide() { clearTimeout(hideTimer); hideTimer = setTimeout(() => { expanded = false; }, 300); }
  function toggle() {
    const next = !$preferences.masterMuted;
    preferencesStore.getState().setMasterMuted(next);
    if (next) audioManager.dispose(); else void audioManager.restart();
  }
  function change(event: Event) {
    const volume = Number((event.currentTarget as HTMLInputElement).value);
    preferencesStore.getState().setMasterVolume(volume);
    if ($preferences.masterMuted && volume > 0) {
      preferencesStore.getState().setMasterMuted(false);
      audioManager.ensurePlayback();
    }
  }
  function outside(event: MouseEvent) { if (expanded && !root.contains(event.target as Node)) expanded = false; }
  onDestroy(() => clearTimeout(hideTimer));
</script>
<svelte:document onmousedown={outside} />
<div role="group" aria-label={volumeLabel} bind:this={root} onmouseenter={show} onmouseleave={hide} onfocusin={show} onfocusout={(event) => { if (!root.contains(event.relatedTarget as Node | null)) hide(); }} class={`flex min-h-9 items-center overflow-hidden rounded-lg border border-white/12 bg-slate-950/90 shadow-lg transition-[width] motion-reduce:transition-none ${variant === 'chrome' ? 'flex-row-reverse' : ''}`} style:width={expanded ? '180px' : '36px'}>
  <button type="button" onclick={toggle} aria-label={action} aria-describedby={unavailable ? 'volume-unavailable' : undefined} title={unavailable ?? action} class="grid h-9 w-9 shrink-0 place-items-center text-slate-300 hover:text-white">
    {#if $health.unavailable || effective === 0}
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="h-5 w-5"><path d="M9.547 3.062A.75.75 0 0 1 10.5 3.75v12.5a.75.75 0 0 1-1.264.546L5.203 13H2.667a.75.75 0 0 1-.7-.48A6.985 6.985 0 0 1 1.5 10c0-.887.165-1.737.468-2.52a.75.75 0 0 1 .7-.48h2.535l4.033-3.796a.75.75 0 0 1 .811-.142ZM13.28 7.22a.75.75 0 1 0-1.06 1.06L13.94 10l-1.72 1.72a.75.75 0 0 0 1.06 1.06L15 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L16.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L15 8.94l-1.72-1.72Z" /></svg>
    {:else}
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="h-5 w-5"><path d="M10.5 3.75a.75.75 0 0 0-1.264-.546L5.203 7H2.667a.75.75 0 0 0-.7.48A6.985 6.985 0 0 0 1.5 10c0 .887.165 1.737.468 2.52.111.29.39.48.7.48h2.535l4.033 3.796A.75.75 0 0 0 10.5 16.25V3.75ZM13.38 7.879a.75.75 0 0 1 1.06 0A4.983 4.983 0 0 1 15.75 11a4.983 4.983 0 0 1-1.31 3.121.75.75 0 1 1-1.06-1.06A3.483 3.483 0 0 0 14.25 11c0-.92-.355-1.758-.94-2.381a.75.75 0 0 1 .07-1.06Z" /></svg>
    {/if}
  </button>
  {#if unavailable}<span id="volume-unavailable" class="sr-only">{unavailable}</span>{/if}
  <div class="flex items-center gap-2 px-2" style:opacity={expanded ? 1 : 0}>
    {#if variant === 'chrome'}<span class="w-8 text-xs text-slate-400">{effective}%</span>{/if}
    <input type="range" min="0" max="100" value={effective} oninput={change} aria-label={volumeLabel} tabindex={expanded ? 0 : -1} class="w-24 accent-cyan-500" />
    {#if variant === 'game'}<span class="w-8 text-xs text-slate-400">{effective}%</span>{/if}
  </div>
</div>
