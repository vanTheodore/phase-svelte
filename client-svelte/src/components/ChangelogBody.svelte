<script lang="ts">
  /**
   * ChangelogBody — port of the WhatsNewModal.tsx helper: the entry body is
   * plain text (never HTML), clamped to 3 lines; the Show more/less toggle is
   * offered only when the text actually overflows the clamp.
   */

  let { body }: { body: string } = $props();

  let el = $state<HTMLParagraphElement | null>(null);
  let expanded = $state(false);
  let overflows = $state(false);

  // Measure while collapsed: a clamped element reports the full content height
  // in scrollHeight but only the clamped height in clientHeight.
  $effect(() => {
    void body;
    expanded = false;
    const target = el;
    if (!target) return;
    // Double rAF: wait for layout after the clamp applies.
    requestAnimationFrame(() => {
      overflows = target.scrollHeight > target.clientHeight + 1;
    });
  });
</script>

<div class="wrap">
  <p bind:this={el} class="body" class:expanded>
    {body}
  </p>
  {#if overflows}
    <button class="toggle" onclick={() => (expanded = !expanded)}>
      {expanded ? "Show less" : "Show more"}
    </button>
  {/if}
</div>

<style>
  .wrap {
    margin-top: 12px;
  }

  .body {
    margin: 0;
    font-size: 14px;
    line-height: 1.625;
    color: var(--color-fg, #cbd5e1);
    white-space: pre-line;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
  }

  .body.expanded {
    display: block;
    overflow: visible;
    -webkit-line-clamp: unset;
    line-clamp: unset;
  }

  .toggle {
    margin-top: 4px;
    font-size: 12px;
    font-weight: 500;
    color: var(--color-fg-muted, #94a3b8);
    transition: color 0.15s;
  }

  .toggle:hover {
    color: var(--color-fg, #cbd5e1);
  }
</style>
