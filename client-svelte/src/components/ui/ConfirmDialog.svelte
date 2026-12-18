<script lang="ts">
  import type { Snippet } from "svelte";
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * ConfirmDialog.tsx — modal confirmation sheet (single/secondary/danger
   * confirm tones). Verbatim classes; Esc/backdrop invoke cancel.
   */

  let {
    open,
    title,
    description = "",
    confirmLabel,
    secondaryLabel = "",
    cancelLabel = m.cmn_cancel(),
    tone = "default",
    onConfirm,
    onSecondary,
    onCancel,
  }: {
    open: boolean;
    title: string;
    description?: string;
    confirmLabel: string;
    secondaryLabel?: string;
    cancelLabel?: string;
    tone?: "default" | "danger";
    onConfirm?: () => void;
    onSecondary?: () => void;
    onCancel: () => void;
    children?: Snippet;
  } = $props();

  let panelEl = $state<HTMLElement | undefined>(undefined);

  const CONFIRM_TONE_CLASS = {
    default:
      "flex-1 border border-white/10 bg-slate-950/86 text-white hover:bg-slate-900/88 focus-visible:border-white/26",
    danger:
      "flex-1 border border-red-400/28 bg-red-950/38 text-red-100 hover:bg-red-900/42 focus-visible:border-red-400/46",
  } as const;

  $effect(() => {
    if (open) {
      panelEl?.focus();
    }
  });

  function onKey(e: KeyboardEvent) {
    if (!open) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      onCancel();
    }
  }
</script>

<svelte:window onkeydown={onKey} />

{#if open}
  <div
    class="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center sm:p-4"
    role="dialog"
    aria-modal="true"
    aria-labelledby={title ? "confirm-title" : undefined}
  >
    <button
      type="button"
      class="absolute inset-0 cursor-default bg-black/62 backdrop-blur-[1.5px]"
      aria-label={cancelLabel}
      onclick={onCancel}
    ></button>

    <section
      bind:this={panelEl}
      tabindex="-1"
      class="card-scale-reset relative z-10 max-h-[min(86dvh,680px)] w-full max-w-[min(92vw,460px)] overflow-y-auto thin-scrollbar rounded-[14px] border border-white/10 bg-[#0a101d] px-5 pt-5 pb-[calc(1.15rem_+_env(safe-area-inset-bottom))] text-white shadow-[0_20px_64px_rgba(0,0,0,0.48)] focus:outline-none"
    >
      <div class="flex flex-col gap-3.5">
        <h3 id="confirm-title" class="text-lg font-semibold leading-tight text-white">
          {title}
        </h3>
        {#if description}
          <div class="text-sm leading-relaxed text-slate-400">{description}</div>
        {/if}

        <div class="flex flex-col gap-2.5 pt-1.5">
          {#if onSecondary && secondaryLabel}
            <button
              type="button"
              onclick={onSecondary}
              class="flex-1 border border-white/10 bg-slate-950/86 px-3.5 py-3 text-[0.72rem] font-semibold tracking-[0.11em] uppercase transition hover:bg-slate-900/88 focus-visible:border-white/26 focus-visible:outline-none"
            >
              {secondaryLabel}
            </button>
          {/if}

          <div class="flex flex-col gap-2 sm:flex-row-reverse">
            {#if onConfirm}
              <button
                type="button"
                onclick={onConfirm}
                class={CONFIRM_TONE_CLASS[tone] +
                  " px-3.5 py-3 text-[0.72rem] font-semibold tracking-[0.11em] uppercase transition focus-visible:outline-none"}
              >
                {confirmLabel}
              </button>
            {/if}
            <button
              type="button"
              onclick={onCancel}
              class="flex-1 border border-white/10 bg-slate-950/72 px-3.5 py-3 text-[0.72rem] font-semibold tracking-[0.11em] uppercase text-slate-300 transition hover:bg-slate-900/76 hover:text-white focus-visible:border-white/26 focus-visible:outline-none"
            >
              {cancelLabel}
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>
{/if}
