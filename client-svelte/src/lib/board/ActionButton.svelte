<script lang="ts">
  import RichLabel from '../mana/RichLabel.svelte';
  import type { GameAction } from '../../../../client/src/adapter/types';
  let { actions, busy, passBusy = false, label, act, passTurn, canPassTurn, stopPassing, canStop, passText, stopText, pending = false, pendingText = 'This decision is not yet available in Svelte.' }: { actions: GameAction[]; busy: boolean; passBusy?: boolean; label: (action: GameAction, index: number) => string | null; act: (action: GameAction) => void; passTurn: () => void; canPassTurn: boolean; stopPassing: () => void; canStop: boolean; passText: string; stopText: string; pending?: boolean; pendingText?: string } = $props();
</script>
<section aria-label="Available actions" class="corner-action-panel flex max-h-[40vh] flex-col gap-1 overflow-y-auto" data-action-button-panel>
  {#if canStop}<button type="button" data-stop-passing class="rounded-lg border border-orange-300/50 bg-orange-800 px-3 py-2 text-sm font-semibold" disabled={busy} onclick={stopPassing}>{stopText}</button>{:else if canPassTurn}<button type="button" data-pass-turn class="rounded-lg border border-white/20 bg-slate-700 px-3 py-2 text-sm font-semibold disabled:opacity-50" disabled={busy || passBusy} onclick={passTurn}>{passText}</button>{/if}
  {#each actions as action, index (`${index}-${action.type}`)}
    {#if label(action, index) !== null}<button type="button" data-action-type={action.type} class={`corner-action-button min-h-10 rounded-lg border px-3 py-2 text-center text-sm font-semibold shadow-lg disabled:opacity-50 ${action.type === 'PassPriority' ? 'corner-action-primary border-blue-300/50 bg-blue-600 text-white hover:bg-blue-500' : 'border-white/20 bg-slate-700 text-slate-50 hover:bg-slate-600'}`} disabled={busy} onclick={() => act(action)}><RichLabel text={label(action, index) ?? ''} /></button>{/if}
  {/each}
  {#if pending || actions.some((action, index) => label(action, index) === null)}<p role="status" data-pending-decision class="rounded border border-amber-600 bg-slate-950 p-2 text-sm text-amber-100">{pendingText}</p>{/if}
</section>

<style>
  .corner-action-panel { min-height: 0; }
  .corner-action-panel > .corner-action-primary { flex: none; }
</style>
