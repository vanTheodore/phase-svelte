<script lang="ts">
  import type { CommanderBracket } from "../../lib/store/prefs.svelte";
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * BracketFilter (port of `components/menu/BracketFilter.tsx`): commander
   * bracket multi-select for the AI Random pool. Empty selection = filter off.
   */
  interface Props {
    selected: CommanderBracket[];
    onChange: (next: CommanderBracket[]) => void;
  }

  let { selected, onChange }: Props = $props();

  const COMMANDER_BRACKETS: readonly CommanderBracket[] = [1, 2, 3, 4, 5];
  const BRACKET_LABEL: Record<CommanderBracket, string> = {
    1: "Exhibition",
    2: "Core",
    3: "Upgraded",
    4: "Optimized",
    5: "cEDH",
  };

  function toggle(b: CommanderBracket) {
    onChange(selected.includes(b) ? selected.filter((x) => x !== b) : [...selected, b].sort((a, c) => a - c));
  }
</script>

<div class="flex flex-wrap gap-1.5" role="group" aria-label={m.menu_bracket_filter_label()}>
  {#each COMMANDER_BRACKETS as b (b)}
    {@const active = selected.includes(b)}
    <button
      type="button"
      aria-pressed={active}
      onclick={() => toggle(b)}
      class={active
        ? "rounded-full border border-indigo-300/60 bg-indigo-500/30 px-2.5 py-1 text-xs font-medium text-indigo-100"
        : "rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-xs font-medium text-slate-400 hover:bg-white/6"}
    >
      {b} {BRACKET_LABEL[b]}
    </button>
  {/each}
</div>
