<script lang="ts">
  /**
   * IntegerField (port of `components/ui/IntegerField.tsx`): bounded integer
   * text box for setup forms. The raw text is held here and the caller is only
   * told about readings that actually parse — an empty or half-typed box leaves
   * the last committed value standing, and blurring re-syncs the display.
   * Rejecting (not clamping) also applies to `max`, so a field backed by a
   * narrow engine type never commits a value the engine cannot hold.
   */
  interface Props {
    id?: string;
    /** The committed value. Shown whenever the box is not being edited. */
    value: number;
    min: number;
    /** Inclusive upper bound; unbounded when omitted. */
    max?: number;
    /** Called only for a reading that is a whole number within min..=max. */
    onCommit: (next: number) => void;
    className?: string;
    ariaLabel?: string;
  }

  let { id, value, min, max, onCommit, className, ariaLabel }: Props = $props();

  // `null` = not editing, show `value`. A string = the user's in-progress text.
  let draft = $state<string | null>(null);

  function onInput(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    draft = input.value;
    // `valueAsNumber` is NaN for an empty or unparseable box, which
    // `isSafeInteger` rejects along with every non-whole reading.
    const reading = input.valueAsNumber;
    if (
      Number.isSafeInteger(reading) &&
      reading >= min &&
      (max === undefined || reading <= max)
    ) {
      onCommit(reading);
    }
  }
</script>

<input
  {id}
  type="number"
  {min}
  {max}
  aria-label={ariaLabel}
  value={draft ?? String(value)}
  oninput={onInput}
  onblur={() => (draft = null)}
  class={className}
/>
