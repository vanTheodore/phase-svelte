<script lang="ts">
  import type { Snippet } from "svelte";
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * MenuShell (port of `components/menu/MenuShell.tsx`, embedded branch): the
   * centered content column every secondary pane shares. Inside the modern
   * shell (this port's only mode) panes read left-aligned and top-anchored —
   * `layout` still governs header alignment exactly as React's `embedded`
   * computation does; the standalone (`!embedded`) footer branch never renders
   * here because the shell owns the scene + chrome.
   */

  interface Props {
    eyebrow?: string;
    title?: string;
    description?: string;
    /** Custom header node, rendered in place of eyebrow/title/description. */
    header?: Snippet;
    aside?: Snippet;
    children: Snippet;
    layout?: "split" | "stacked";
    /** Tailwind max-width class for the embedded content column. */
    contentWidthClass?: string;
    compactTopPadding?: boolean;
    fillEmbeddedHeight?: boolean;
  }

  let {
    eyebrow,
    title,
    description,
    header,
    aside,
    children,
    layout = "split",
    contentWidthClass = "max-w-[1180px]",
    compactTopPadding = false,
    fillEmbeddedHeight = false,
  }: Props = $props();

  // Shell-embedded is this port's constant (React: useInShell()).
  const embedded = true;
  const centered = $derived(layout === "stacked" && !embedded);
  const widthClass = $derived(embedded ? contentWidthClass : "max-w-7xl");
  const hasHeader = $derived(Boolean(header || eyebrow || title || description || aside));
</script>

<div
  class="relative z-10 mx-auto flex w-full flex-col justify-start {widthClass} {embedded
    ? compactTopPadding
      ? 'px-6 pb-9 pt-1 lg:px-9'
      : 'px-6 py-9 lg:px-9'
    : 'min-h-screen px-6 py-16 lg:px-10'}"
>
  <div
    class="{centered
      ? 'flex flex-col items-center gap-8'
      : layout === 'stacked'
        ? 'flex flex-col items-start gap-8'
        : 'grid items-start gap-8 lg:grid-cols-[minmax(0,0.84fr)_minmax(0,1.16fr)]'} {fillEmbeddedHeight
      ? 'min-h-0 flex-1 flex flex-col'
      : ''}"
  >
    {#if hasHeader}
      <section class="flex w-full flex-col {centered ? 'items-center' : 'items-start'}">
        {#if header}
          {@render header()}
        {:else}
          {#if eyebrow}
            <div class="menu-kicker text-amber-100/58">{eyebrow}</div>
          {/if}
          {#if title}
            <h1
              class="menu-display text-balance text-[2.4rem] leading-[1.02] text-white sm:text-[3.1rem] {eyebrow
                ? 'mt-4'
                : ''} {centered ? 'max-w-3xl text-center' : 'max-w-xl'}"
            >
              {title}
            </h1>
          {/if}
          {#if description}
            <p class="mt-4 text-[0.97rem] leading-7 text-slate-400 {centered ? 'max-w-3xl text-center' : 'max-w-2xl'}">
              {description}
            </p>
          {/if}
        {/if}
        {#if aside}
          <div class="mt-6 w-full {centered ? 'max-w-4xl' : ''}">
            {@render aside()}
          </div>
        {/if}
      </section>
    {/if}

    <section class="{centered ? 'flex w-full max-w-5xl justify-center' : 'w-full'} {fillEmbeddedHeight
      ? 'min-h-0 flex-1 flex flex-col'
      : ''}">
      {@render children()}
    </section>
  </div>
  {#if !embedded}
    <p class="mt-16 text-center text-[0.68rem] leading-5 text-slate-500/70">{m.menu_disclaimer()}</p>
  {/if}
</div>
