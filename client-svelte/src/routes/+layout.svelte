<script lang="ts">
  import '../../../client/node_modules/@fontsource-variable/newsreader/index.css';
  import '../../../client/node_modules/@fontsource-variable/jetbrains-mono/index.css';
  import '../app.css';
  import { page } from '$app/state';
  import AppShell from '../lib/chrome/AppShell.svelte';
  import AppToast from '../lib/chrome/AppToast.svelte';
  let { children } = $props();
</script>
{#if page.url.pathname.startsWith('/game')}
  <main class="mx-auto max-w-3xl px-6 py-10">{@render children()}</main>
{:else}
  <AppShell>{@render children()}</AppShell>
{/if}
<AppToast />
