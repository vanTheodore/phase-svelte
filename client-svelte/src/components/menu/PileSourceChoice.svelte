<script lang="ts">
    import { deckSupplyForFormat, type DeckSupply, type PileChoice, type PileSource } from "../../lib/services/pileSource";
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * PileSourceChoice (port of `components/menu/PileSourceChoice.tsx`): the
   * host's pile picker; renders only when the engine says the host supplies
   * the pile. Saved-deck compat evaluation lands with the deck subsystem —
   * there are no saved decks to offer yet, and `deckSupplyForFormat` answers
   * the port's engine-absent path ("PlayerBuilt") so this renders null for
   * every format today, exactly like React for player-built formats.
   */
  interface Props {
    format: string | null;
    value: PileSource;
    onChange: (next: PileChoice) => void;
  }

  let { format, value, onChange }: Props = $props();

  let supply = $state<{ format: string; supply: DeckSupply } | null>(null);

  $effect(() => {
    if (format === null) return;
    const wanted = format;
    let cancelled = false;
    void (async () => {
      let answer: DeckSupply;
      try {
        answer = await deckSupplyForFormat(wanted);
      } catch {
        answer = "PlayerBuilt";
      }
      if (!cancelled) supply = { format: wanted, supply: answer };
    })();
    return () => {
      cancelled = true;
    };
  });

  const pileName = $derived(value.type === "SavedDeck" ? value.name : null);

  // Saved-deck names + compat reasons arrive with the deck subsystem; today
  // the list is empty and no reason set can accumulate.
  const savedNames: string[] = [];
  const shownReasons: string[] = [];

  const DEFAULT_OPTION = "";
</script>

{#if format !== null && supply?.format === format && supply.supply === "HostPile"}
  <label class="flex flex-col gap-1">
    <span class="text-xs text-slate-400">{m.menu_pile_source_label()}</span>
    <select
      aria-label={m.menu_pile_source_label()}
      value={pileName ?? DEFAULT_OPTION}
      onchange={(e) => {
        const name = (e.currentTarget as HTMLSelectElement).value;
        onChange(
          name === DEFAULT_OPTION
            ? { source: { type: "Default" }, legal: true }
            : { source: { type: "SavedDeck", name }, legal: false },
        );
      }}
      class="rounded-lg border border-gray-700 bg-gray-800/60 px-2 py-1.5 text-sm text-white"
    >
      <option value={DEFAULT_OPTION}>{m.menu_pile_source_default()}</option>
      {#each savedNames as name (name)}
        <option value={name}>{name}</option>
      {/each}
    </select>
    {#if shownReasons.length > 0}
      <ul role="alert" class="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
        {#each shownReasons as reason (reason)}
          <li>{reason}</li>
        {/each}
      </ul>
    {/if}
  </label>
{/if}
