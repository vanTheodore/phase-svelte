<script lang="ts">
  import type { GameState, Phase, PriorityPassingMode } from '../../../../client/src/adapter/types';
  import { PRIORITY_PASSING_MODES, preferencesStore } from '../../../../client/src/stores/preferencesStoreCore';
  import { effectivePriorityPassingMode, selectPriorityMode } from '../../../../client/src/stores/effectivePriorityPassingModeCore';
  import { game } from '../game/session';
  import { toReadable } from '../zustand-readable';
  import i18n from '../../../../client/src/i18n/core';
  import { cyclePhaseStops } from '../../../../client/src/components/controls/phaseStopCore';
  let { state, language }: { state: GameState; language: string } = $props();
  const preferences = toReadable(preferencesStore);
  let mode = $derived.by(() => { $game; $preferences; return effectivePriorityPassingMode(); });
  function text(key: string) { language; return i18n.t(key, { ns: 'game' }); }
  const phases: Phase[] = ['Upkeep', 'Draw', 'PreCombatMain', 'BeginCombat', 'DeclareAttackers', 'DeclareBlockers', 'CombatDamage', 'EndCombat', 'PostCombatMain', 'End', 'Cleanup'];
  function cycle(phase: Phase) {
    preferencesStore.getState().setPhaseStops(cyclePhaseStops(preferencesStore.getState().phaseStops, phase));
  }
</script>
<div class="flex items-center gap-1 rounded-lg border border-cyan-900 bg-slate-950/95 px-1 py-1 text-xs text-slate-100">
  <label><span class="sr-only">{text('priorityControl.label')}</span><select aria-label={text('priorityControl.label')} value={mode} onchange={(event) => selectPriorityMode(event.currentTarget.value as PriorityPassingMode)} class="max-w-32 rounded bg-slate-800 px-1 py-1 text-xs">{#each PRIORITY_PASSING_MODES as item}<option value={item}>{text(`priorityControl.${item}`)}</option>{/each}</select></label>
  <details class="relative"><summary class="cursor-pointer rounded px-2 py-1 hover:bg-slate-800">{text('phaseStop.sheetTitle')}</summary><div class="absolute bottom-full right-0 z-50 max-h-[50vh] w-48 overflow-auto rounded border border-white/20 bg-slate-900 p-2 shadow-xl">{#each phases as phase}<button type="button" class="flex w-full justify-between rounded px-2 py-1 text-left hover:bg-slate-700" aria-pressed={$preferences.phaseStops.some(stop => stop.phase === phase)} onclick={() => cycle(phase)}><span>{text(`phaseShortName.${phase}`)}{state.phase === phase ? ' •' : ''}</span><span>{text(`phaseStop.scopeShort${$preferences.phaseStops.find(stop => stop.phase === phase)?.scope ?? 'Off'}`)}</span></button>{/each}</div></details>
</div>
