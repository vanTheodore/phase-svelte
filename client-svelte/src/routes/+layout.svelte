<script lang="ts">
  import '../app.css';
  let { children } = $props();
</script>
<div class="mx-auto max-w-3xl px-6 py-10">
  <nav aria-label="Foundation navigation" class="mb-12 flex gap-6 border-b border-stone-700 pb-4 text-sm">
    <a href="/">Phase / Svelte</a>
    <a href="/game">Play</a>
    <a href="/foundation">Foundation status</a>
  </nav>
  {@render children()}
</div>
