<script lang="ts">
  import MenuSelect from "../ui/MenuSelect.svelte";
  import { AI_DECK_RANDOM, type AiDeckSelection } from "../../lib/store/prefs.svelte";
  import type { AiDeckCandidate } from "../../lib/services/aiDeckCatalog";
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * AiDeckPicker (port of `components/menu/AiDeckPicker.tsx`): one AI seat's
   * deck dropdown — Random first, then each legal catalog deck labeled
   * `name — source · archetype · coverage%`.
   */
  interface Props {
    /** The seat's current selection: a catalog id or `AI_DECK_RANDOM`. */
    value: AiDeckSelection;
    /** Every legal catalog deck — always listed as explicit options. */
    candidates: AiDeckCandidate[];
    /** The filtered Random pool — drives only the "Random (N)" count label. */
    randomPool: AiDeckCandidate[];
    onChange: (value: AiDeckSelection) => void;
    /** Trigger button classes. */
    className: string;
    /** Wrapper classes around the trigger. */
    wrapperClassName?: string;
  }

  let { value, candidates, randomPool, onChange, className, wrapperClassName = "" }: Props = $props();

  const isRandom = $derived(value === AI_DECK_RANDOM);
  // Explicit pins always list the full legal catalog.
  const selectionValid = $derived(isRandom || candidates.some((d) => d.id === value));
  const effectiveSelection: AiDeckSelection = $derived(selectionValid ? value : AI_DECK_RANDOM);

  const randomDeckLabel = $derived(
    randomPool.length === 1
      ? m.menu_ai_opponent_deck_random_count_one({ count: String(randomPool.length) })
      : m.menu_ai_opponent_deck_random_count_other({ count: String(randomPool.length) }),
  );

  function sourceLabel(candidate: AiDeckCandidate): string {
    switch (candidate.source.type) {
      case "saved":
        return candidate.source.feedId
          ? m.menu_ai_opponent_source_feed()
          : m.menu_ai_opponent_source_user();
      case "feed":
        return candidate.source.feedId ?? "";
      case "precon":
        return m.menu_ai_opponent_source_precon();
    }
  }

  function formatDeckLabel(candidate: AiDeckCandidate): string {
    const suffix = [
      sourceLabel(candidate),
      candidate.archetype,
      candidate.coveragePct != null ? `${candidate.coveragePct}%` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    return suffix ? `${candidate.name} — ${suffix}` : candidate.name;
  }

  const items = $derived([
    { id: AI_DECK_RANDOM, label: randomDeckLabel },
    ...candidates.map((d) => ({ id: d.id, label: formatDeckLabel(d) })),
  ]);

  const selectedDeckLabel = $derived(
    effectiveSelection === AI_DECK_RANDOM
      ? randomDeckLabel
      : (items.find((item) => item.id === effectiveSelection)?.label ?? randomDeckLabel),
  );
</script>

<div class={wrapperClassName}>
  <MenuSelect
    label={selectedDeckLabel}
    value={effectiveSelection}
    {items}
    onValueChange={(next) => onChange(next)}
    triggerClassName={className}
  />
</div>
