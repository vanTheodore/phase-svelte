<script lang="ts">
  import type { Snippet } from "svelte";
  import LanguageFlag from "./LanguageFlag.svelte";

  /**
   * MenuSelect.tsx — accessible select rendered as a fixed-anchored
   * dropdown (the `menuLayout="dropdown"` path both settings call sites
   * use; bottom-sheet + filter variants omitted). Option rows carry the
   * verbatim classes; anchoring flips the panel above the trigger when
   * the viewport has no room below.
   */

  type MenuItem = { id: string; label: string; icon?: Snippet; flag?: string };
  type MenuGroup = { label: string; items: MenuItem[] };

  let {
    label,
    value,
    items = [],
    groups = [],
    onValueChange,
    triggerClassName = "",
    menuClassName = "",
    chevronClassName = "",
    disabled = false,
    ariaLabel,
    fitContainer = false,
  }: {
    label: string;
    value: string;
    items?: MenuItem[];
    groups?: MenuGroup[];
    onValueChange: (id: string) => void;
    triggerClassName?: string;
    menuClassName?: string;
    chevronClassName?: string;
    disabled?: boolean;
    ariaLabel?: string;
    fitContainer?: boolean;
  } = $props();

  let open = $state(false);
  let triggerEl = $state<HTMLButtonElement | undefined>(undefined);
  let menuEl = $state<HTMLDivElement | undefined>(undefined);
  let measureEl = $state<HTMLSpanElement | undefined>(undefined);
  let minWidthPx = $state<number | undefined>(undefined);
  let menuStyle = $state<{ top?: number; bottom?: number; left: number; width: number; maxHeight: number }>({
    left: 0,
    width: 0,
    maxHeight: 280,
  });
  let activeIndex = $state(-1);

  const listboxId = `menu-select-${String(Math.random()).slice(2, 9)}`;
  const flatItems = $derived(groups.length > 0 ? groups.flatMap((g) => g.items) : items);

  // Content-fit min-width (port of React MenuSelect's measure sizer): sample
  // the current label and every option at text-sm, then hold the widest +
  // chevron/gap/padding room. `fitContainer` fills its container instead.
  $effect(() => {
    const measure = measureEl;
    if (!measure) return;
    void label;
    void flatItems;
    if (fitContainer) {
      minWidthPx = undefined;
      return;
    }
    let contentWidth = 0;
    for (const sample of [label, ...flatItems.map((item) => item.label)]) {
      measure.textContent = sample;
      contentWidth = Math.max(contentWidth, measure.offsetWidth);
    }
    // px-3 padding + chevron + gap between label and icon.
    minWidthPx = Math.min(contentWidth + 48, 320);
  });

  function computeAnchoredStyle() {
    const trigger = triggerEl;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const left = rect.left;
    const width = rect.width;
    const below = window.innerHeight - rect.bottom;
    const above = rect.top;
    if (below >= 120 || below >= above) {
      menuStyle = { top: rect.bottom + 4, left, width, maxHeight: Math.max(120, Math.min(280, below - 8)) };
    } else {
      menuStyle = { bottom: window.innerHeight - rect.top + 4, left, width, maxHeight: Math.max(120, Math.min(280, above - 8)) };
    }
  }

  function toggleOpen() {
    open = !open;
    activeIndex = -1;
    if (open) {
      queueMicrotask(() => {
        computeAnchoredStyle();
        menuEl?.focus();
      });
    }
  }

  function closeMenu() {
    open = false;
    activeIndex = -1;
    triggerEl?.focus();
  }

  function choose(id: string) {
    onValueChange(id);
    closeMenu();
  }

  function handleMenuKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeMenu();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      activeIndex = Math.min(activeIndex + 1, flatItems.length - 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      activeIndex = Math.max(activeIndex - 1, 0);
    } else if (e.key === "Home") {
      e.preventDefault();
      activeIndex = 0;
    } else if (e.key === "End") {
      e.preventDefault();
      activeIndex = flatItems.length - 1;
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const item = flatItems[activeIndex];
      if (item) choose(item.id);
    } else if (e.key === "Tab") {
      closeMenu();
    }
  }

  function onWindowClick(e: MouseEvent) {
    if (!open) return;
    const t = e.target as Node;
    if (menuEl?.contains(t) || triggerEl?.contains(t)) return;
    open = false;
    activeIndex = -1;
  }

  function onWindowResize() {
    if (open) computeAnchoredStyle();
  }
</script>

<svelte:window onclick={onWindowClick} onresize={onWindowResize} />

<div class="relative" style={minWidthPx ? `min-width: ${minWidthPx}px` : undefined}>
  <span
    bind:this={measureEl}
    aria-hidden="true"
    class="pointer-events-none invisible absolute text-sm whitespace-nowrap"
  ></span>
  <button
    bind:this={triggerEl}
    type="button"
    {disabled}
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-controls={open ? listboxId : undefined}
    aria-label={ariaLabel ?? label}
    onclick={toggleOpen}
    class={triggerClassName}
  >
    <span class="min-w-0 truncate" title={label}>{label}</span>
    <svg
      class="h-4 w-4 shrink-0 {chevronClassName}"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
    </svg>
  </button>

  {#if open}
    <div
      bind:this={menuEl}
      id={listboxId}
      role="listbox"
      aria-label={label}
      tabindex="-1"
      onkeydown={handleMenuKeyDown}
      class="thin-scrollbar fixed z-50 flex flex-col overflow-x-hidden overflow-y-auto overscroll-contain border border-white/10 bg-[#0a0f1b] py-1 shadow-xl rounded-[8px] {menuClassName}"
      style="top: {menuStyle.top ?? 'auto'}; bottom: {menuStyle.bottom ?? 'auto'}; left: {menuStyle.left}px; width: {menuStyle.width}px; max-height: {menuStyle.maxHeight}px;"
    >
      {#each groups as group (group.label)}
        <div role="presentation">
          <div
            role="presentation"
            class="px-3 py-1.5 text-[0.62rem] font-semibold tracking-[0.18em] uppercase text-slate-500"
          >
            {group.label}
          </div>
          {#each group.items as item (item.id)}
            <button
              type="button"
              role="option"
              aria-selected={item.id === value}
              onclick={() => choose(item.id)}
              class="flex min-h-10 items-center gap-2 px-3 py-2 text-left text-sm text-slate-300 transition hover:bg-white/[0.04] hover:text-white focus:bg-white/[0.07] focus:outline-none {item.id ===
              value
                ? 'bg-white/10 text-white'
                : ''}"
            >
              {#if item.icon}
                {@render item.icon()}
              {/if}
              <span class="min-w-0 flex-1 truncate">{item.label}</span>
            </button>
          {/each}
        </div>
      {/each}
      {#if groups.length === 0}
        {#each items as item (item.id)}
          <button
            type="button"
            role="option"
            aria-selected={item.id === value}
            onclick={() => choose(item.id)}
            class="flex min-h-10 items-center gap-2 px-3 py-2 text-left text-sm text-slate-300 transition hover:bg-white/[0.04] hover:text-white focus:bg-white/[0.07] focus:outline-none {item.id ===
            value
              ? 'bg-white/10 text-white'
              : ''}"
          >
            {#if item.icon}
              {@render item.icon()}
            {:else if item.flag}
              <LanguageFlag lng={item.flag} class="h-4 w-6 shrink-0 rounded-sm object-cover" />
            {/if}
            <span class="min-w-0 flex-1 truncate">{item.label}</span>
          </button>
        {/each}
      {/if}
    </div>
  {/if}
</div>
