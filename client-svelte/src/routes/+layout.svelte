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
  let { children } = $props();
  onMount(mountAudio);
  $effect(() => {
    const path = page.url.pathname;
    // The game page owns its transition from setup to battlefield.
    if (!path.startsWith('/game')) audioManager.setContext(path.startsWith('/deck-builder') || path.startsWith('/my-decks') ? 'deck_builder' : 'menu');
  });
</script>
{#if page.url.pathname.startsWith('/game')}
  <main class="h-[100dvh] overflow-hidden">{@render children()}</main>
{:else}
  <AppShell>{@render children()}</AppShell>
{/if}
<div class="fixed right-3 top-3 z-[70]"><VolumeControl variant={page.url.pathname.startsWith('/game') ? 'game' : 'chrome'} /></div>
<AppToast />
