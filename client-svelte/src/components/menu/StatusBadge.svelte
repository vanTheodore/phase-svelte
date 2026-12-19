<script lang="ts">
  /** StatusBadge (port of `StatusBadge` in `components/menu/MyDecks.tsx`). */
  interface Props {
    label: string;
    active: boolean;
  }

  let { label, active }: Props = $props();
</script>

<span
  class="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider {active
    ? 'bg-emerald-500/80 text-black'
    : 'bg-gray-700/80 text-gray-200'}"
>
  {label}
</span>
