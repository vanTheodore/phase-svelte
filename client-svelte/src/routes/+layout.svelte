<script lang="ts">
  import '../../../client/node_modules/@fontsource-variable/newsreader/index.css';
  import '../../../client/node_modules/@fontsource-variable/jetbrains-mono/index.css';
  import '../app.css';
  import { page } from '$app/state';
  import AppShell from '../lib/chrome/AppShell.svelte';
  import AppToast from '../lib/chrome/AppToast.svelte';
  import { onMount } from 'svelte';
  import { mountAudio } from '../lib/audio';
  import { audioManager } from '../../../client/src/audio/AudioManager';
  import VolumeControl from '../lib/chrome/VolumeControl.svelte';
  import { initializeApplication } from '../lib/startup';
  let { children } = $props();
  let ready = $state(false), startupError = $state(''), starting = $state(false);
  let alive = false, stopAudio: (() => void) | undefined;
  async function start() {
    if (starting || ready) return;
    starting = true; startupError = '';
    try {
      await initializeApplication();
      if (alive) { stopAudio = mountAudio(); ready = true; }
    } catch (error) {
      if (alive) startupError = error instanceof Error ? error.message : String(error);
    } finally { if (alive) starting = false; }
  }
  onMount(() => { alive = true; void start(); return () => { alive = false; stopAudio?.(); }; });
  $effect(() => {
    if (!ready) return;
    const path = page.url.pathname;
    // The game page owns its transition from setup to battlefield.
    if (!path.startsWith('/game')) audioManager.setContext(path.startsWith('/deck-builder') || path.startsWith('/my-decks') ? 'deck_builder' : 'menu');
  });
</script>
{#if !ready}
  <main class="p-6" aria-live="polite">{#if startupError}<p role="alert">Unable to start Phase: {startupError}</p><button type="button" onclick={start} disabled={starting}>Try again</button>{:else}<p>Starting Phase…</p>{/if}</main>
{:else if page.url.pathname.startsWith('/game')}
  <main class="h-[100dvh] overflow-hidden">{@render children()}</main>
{:else}
  <AppShell>{@render children()}</AppShell>
{/if}
{#if ready}<div class="fixed right-3 top-3 z-[70]"><VolumeControl variant={page.url.pathname.startsWith('/game') ? 'game' : 'chrome'} /></div>
<AppToast />{/if}
