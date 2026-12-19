<script lang="ts">
  import { CHALLENGE_DECK_REGISTRY } from "../../lib/formats/challengeDeckRegistry";
  import type { ChallengeDeck } from "../../lib/formats/types";
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * HordeDeckSelector (port of `components/setup/HordeDeckSelector.tsx`):
   * picker for the self-piloting Horde deck the survivors face. The list comes
   * from the registry mirror of the engine's `ChallengeDeck::registry()` —
   * labels, descriptions and rules are engine-owned.
   */
  interface Props {
    /** Currently selected challenge deck. */
    value: ChallengeDeck;
    onChange: (deck: ChallengeDeck) => void;
  }

  let { value, onChange }: Props = $props();
</script>

<div class="space-y-2">
  <div>
    <h3 class="text-sm font-medium text-white/90">{m.gameSetup_hordeDeck_title()}</h3>
    <p class="mt-0.5 text-xs text-white/50">{m.gameSetup_hordeDeck_subtitle()}</p>
  </div>

  <div role="radiogroup" aria-label={m.gameSetup_hordeDeck_title()} class="space-y-1.5">
    {#each CHALLENGE_DECK_REGISTRY as meta (meta.deck)}
      {@const selected = meta.deck === value}
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onclick={() => onChange(meta.deck)}
        class="flex w-full items-start gap-3 rounded-lg border px-3 py-2 text-left transition-colors {selected
          ? 'border-amber-400/40 bg-amber-400/10'
          : 'border-white/8 bg-white/2 hover:border-white/20 hover:bg-white/5'}"
      >
        <span
          class="mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide {selected
            ? 'bg-amber-400/20 text-amber-200'
            : 'bg-white/10 text-white/60'}"
        >
          {meta.short_label}
        </span>
        <span class="min-w-0 flex-1">
          <span class="block text-sm text-white/90">{meta.label}</span>
          <span class="mt-0.5 block text-xs text-white/50">{meta.description}</span>
          {#if selected}
            <span class="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              {#each meta.rules as rule (rule.label)}
                <span class="contents">
                  <span class="text-[10px] font-semibold uppercase tracking-wide text-amber-200/70">
                    {rule.label}
                  </span>
                  <span class="text-xs text-white/70">{rule.detail}</span>
                </span>
              {/each}
            </span>
          {/if}
        </span>
      </button>
    {/each}
  </div>
</div>
