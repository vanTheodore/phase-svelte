<script lang="ts">
  import type { Snippet } from "svelte";
  let { title, children, footer }: { title: string; children: Snippet; footer?: Snippet } = $props();
</script>

<section
  class="rounded-[20px] border border-white/10 bg-black/18 p-4 shadow-[0_18px_54px_rgba(0,0,0,0.18)] backdrop-blur-md sm:p-5"
>
  <h3 class="mb-4 text-[0.68rem] font-semibold tracking-[0.22em] uppercase text-slate-500">{title}</h3>
  {@render children()}
  {#if footer}
    <div class="mt-2">{@render footer()}</div>
  {/if}
</section>
