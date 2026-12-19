<script lang="ts">
  import type { Snippet } from "svelte";

  /** MenuPanel (port of `MenuPanel` in `components/menu/MenuShell.tsx`): the
   *  glass content card secondary panes stack their controls on. */
  interface Props {
    className?: string;
    children: Snippet;
  }

  let { className = "", children }: Props = $props();
</script>

<div
  class="surface-card rounded-[10px] border border-white/10 p-5 shadow-[0_12px_32px_rgba(0,0,0,0.28)] backdrop-blur-md {className}"
>
  {@render children()}
</div>
