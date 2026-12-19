<script lang="ts">
  import type { Snippet } from "svelte";

  /**
   * AddDeckTile (port of `AddDeckTile` in `components/menu/MyDecks.tsx`):
   * shared call-to-action tile used for "Import Deck" and "Preconstructed" in
   * the deck grid. Keeps the two entry points visually identical so the only
   * thing that differs is the icon + label.
   */
  interface Props {
    label: string;
    icon: Snippet;
    onclick: () => void;
    disabled?: boolean;
    active?: boolean;
  }

  let { label, icon, onclick, disabled = false, active = false }: Props = $props();
</script>

<button
  {onclick}
  {disabled}
  class="group relative flex h-full min-h-[11rem] flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed transition {disabled
    ? 'cursor-not-allowed opacity-50'
    : active
      ? 'border-indigo-300/70 bg-indigo-500/10 ring-2 ring-indigo-300/45'
      : 'border-white/12 hover:bg-white/5 hover:border-white/25'}"
>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 20 20"
    fill="currentColor"
    class="h-8 w-8 transition-colors {active ? 'text-indigo-200' : 'text-gray-500'} {disabled || active
      ? ''
      : 'group-hover:text-gray-300'}"
  >
    {@render icon()}
  </svg>
  <span
    class="text-xs font-medium transition-colors {active
      ? 'text-indigo-100'
      : 'text-gray-500'} {disabled || active ? '' : 'group-hover:text-gray-300'}"
  >
    {label}
  </span>
</button>
