<script lang="ts">
  import type { Snippet } from "svelte";
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * ModalPanelShell.tsx — portal-style modal shell: dim backdrop, header
   * (eyebrow / title / subtitle + close), scrollable body. Focus trapping
   * and the framer entrance animation are simplified (Esc + backdrop close,
   * CSS transition); the chrome classes are verbatim.
   */

  let {
    title,
    subtitle = "",
    eyebrow = "",
    onClose,
    maxWidthClassName = "max-w-4xl",
    bodyClassName = "",
    overlayClassName = "z-50",
    children,
  }: {
    title: string;
    subtitle?: string;
    eyebrow?: string;
    onClose: () => void;
    maxWidthClassName?: string;
    bodyClassName?: string;
    overlayClassName?: string;
    children: Snippet;
  } = $props();

  const resolvedEyebrow = $derived(eyebrow || m.cmn_modal_eyebrow());

  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<div
  class="fixed inset-0 flex items-stretch px-0 py-0 lg:items-center lg:justify-center lg:px-4 lg:py-6 {overlayClassName}"
  role="presentation"
>
  <button
    type="button"
    class="absolute inset-0 bg-black/68"
    onclick={onClose}
    aria-label={m.cmn_close_named({ name: title })}
  ></button>

  <div
    role="dialog"
    aria-modal="true"
    aria-label={title}
    tabindex="-1"
    class="card-scale-reset relative z-10 flex h-full w-full flex-col overflow-hidden border-white/10 bg-[#0b1020] pt-[env(safe-area-inset-top)] shadow-[0_18px_48px_rgba(0,0,0,0.48)] lg:h-auto lg:max-h-[calc(100vh_-_3rem_-_env(safe-area-inset-top)_-_env(safe-area-inset-bottom))] lg:rounded-[12px] lg:border lg:pt-0 {maxWidthClassName}"
  >
    <div
      class="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-4 lg:gap-4 lg:px-6 lg:py-5"
    >
      <div class="min-w-0">
        {#if resolvedEyebrow}
          <div class="text-[0.62rem] uppercase tracking-[0.22em] text-slate-500 lg:text-[0.68rem]">
            {resolvedEyebrow}
          </div>
        {/if}
        <h2 class="mt-1 text-lg font-semibold text-white lg:text-xl">{title}</h2>
        {#if subtitle}
          <p class="mt-1 text-sm text-slate-400">{subtitle}</p>
        {/if}
      </div>
      <button
        type="button"
        onclick={onClose}
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-white/10 bg-slate-950/80 text-slate-400 transition hover:bg-slate-900 hover:text-white lg:h-11 lg:w-11"
        aria-label={m.cmn_close_named({ name: title })}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          class="h-4 w-4 lg:h-5 lg:w-5"
          ><path
            d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"
          /></svg
        >
      </button>
    </div>

    <div
      class="thin-scrollbar min-h-0 flex-1 pb-[calc(1rem_+_env(safe-area-inset-bottom))] lg:pb-[env(safe-area-inset-bottom)] {bodyClassName}"
    >
      {@render children()}
    </div>
  </div>
</div>
