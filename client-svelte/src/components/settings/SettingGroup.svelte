<script lang="ts">
  import type { Snippet } from "svelte";
  let {
    label,
    description = "",
    children,
  }: { label: string; description?: string; children: Snippet } = $props();
</script>

<div class="mb-5">
  <p class="mb-2 text-[0.68rem] font-semibold tracking-[0.18em] uppercase text-slate-500">{label}</p>
  {@render children()}
  {#if description}
    <p class="mt-2 text-xs leading-relaxed text-slate-500">{description}</p>
  {/if}
</div>
