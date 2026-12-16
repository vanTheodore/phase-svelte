<script lang="ts">
  import type { GameAction } from '../../../../client/src/adapter/types';
  let { actions, busy, label, act }: { actions: GameAction[]; busy: boolean; label: (action: GameAction, index: number) => string; act: (action: GameAction) => void } = $props();
</script>
<section aria-label="Available actions" class="corner-action-panel flex max-h-[40vh] flex-col gap-1 overflow-y-auto" data-action-button-panel>
  {#each actions as action, index (`${index}-${action.type}`)}
    <button type="button" data-action-type={action.type} class={`corner-action-button min-h-10 rounded-lg border px-3 py-2 text-center text-sm font-semibold shadow-lg disabled:opacity-50 ${action.type === 'PassPriority' ? 'corner-action-primary border-blue-300/50 bg-blue-600 text-white hover:bg-blue-500' : 'border-white/20 bg-slate-700 text-slate-50 hover:bg-slate-600'}`} disabled={busy} onclick={() => act(action)}>{label(action, index)}</button>
  {/each}
</section>

<style>
  .corner-action-panel { min-height: 0; }
  .corner-action-panel > .corner-action-primary { flex: none; }
</style>
