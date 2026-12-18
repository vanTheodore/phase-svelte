<script lang="ts">
  import type { Snippet } from 'svelte';
  import { focusDialog } from '../dialog/focusDialog';
  let { title, subtitle, children, footer }: { title: string; subtitle?: string; children: Snippet; footer: Snippet } = $props();
</script>
<div role="presentation" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
  <div use:focusDialog role="dialog" tabindex="-1" aria-modal="true" aria-label={title} class="flex max-h-full w-full max-w-4xl flex-col gap-4 rounded-xl border border-cyan-800 bg-slate-950 p-4 text-white shadow-2xl">
    <header><h2 class="text-xl font-bold">{title}</h2>{#if subtitle}<p>{subtitle}</p>{/if}</header>
    {@render children()}
    {@render footer()}
  </div>
</div>
