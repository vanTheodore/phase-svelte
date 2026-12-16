<script lang="ts">
  import type { GameAction } from '../../../../client/src/adapter/types';
  let { actions, busy, label, act }: { actions: GameAction[]; busy: boolean; label: (action: GameAction) => string; act: (action: GameAction) => void } = $props();
</script>
<section aria-label="Available actions" class="corner-action-panel rounded-[9px] border border-white/10 bg-slate-950/92 p-3 shadow-[0_12px_32px_rgba(15,23,42,0.45)]" data-action-button-panel>
  <h2 class="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-300">Legal actions</h2>
  {#if !actions.length}<p class="text-sm text-slate-400">Waiting for the engine or opponent.</p>{/if}
  <div class="flex flex-wrap gap-2">{#each actions as action, index (`${index}-${action.type}`)}<button type="button" class={`rounded-lg border px-3 py-2 font-semibold disabled:opacity-50 ${action.type === 'PassPriority' ? 'border-blue-300/50 bg-blue-600 text-white hover:bg-blue-500' : 'border-amber-500/60 bg-slate-900 text-amber-100 hover:bg-slate-800'}`} disabled={busy} onclick={() => act(action)}>{label(action)}</button>{/each}</div>
</section>
