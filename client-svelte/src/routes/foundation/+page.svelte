<script lang="ts">
  import PhaseNotification from '../../lib/PhaseNotification.svelte';
</script>
<svelte:head><title>Foundation status — Phase</title></svelte:head>
<main>
  <p class="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-amber-200">Migration status</p>
  <h1 class="mb-4 text-3xl font-semibold">Foundation, not parity</h1>
  <p class="max-w-xl leading-relaxed text-stone-300">The React client remains the reference. Static routing and the Svelte toolchain can be tested independently; a real engine session is still required.</p>
  <PhaseNotification />
  <p class="mt-8"><a href="/">← Back to overview</a></p>
</main>
