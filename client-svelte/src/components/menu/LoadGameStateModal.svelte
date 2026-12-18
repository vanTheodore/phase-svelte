<script lang="ts">
  import { menuButtonClass } from "../../lib/ui/menuButtonClass";
  import type { PersistedGameState } from "../../lib/engine/types";
  import {
    gameStateFromImportText,
    readImportFile,
  } from "../../lib/services/gameStateImport";
  import * as m from "../../lib/paraglide/messages.js";

  /**
   * LoadGameStateModal.tsx — paste/file import of an authoritative GameState.
   * Verbatim classes; framer-motion entrance replaced by a CSS transition
   * (opacity + scale, same 0.2s feel). The caller owns engine admission,
   * persistence, and navigation (`onLoaded`).
   */

  let {
    open,
    onClose,
    onLoaded,
  }: {
    open: boolean;
    onClose: () => void;
    onLoaded: (state: PersistedGameState) => Promise<void>;
  } = $props();

  type LoadTab = "paste" | "file";

  let tab = $state<LoadTab>("paste");
  let pasteText = $state("");
  let error = $state<string | null>(null);
  let loading = $state(false);
  let fileInputEl = $state<HTMLInputElement | undefined>(undefined);

  function resetAndClose() {
    pasteText = "";
    error = null;
    tab = "paste";
    onClose();
  }

  async function handleLoad(input: string | File) {
    if (loading) return;
    loading = true;
    error = null;
    try {
      const text = typeof input === "string" ? input : await readImportFile(input);
      const state = gameStateFromImportText(text);
      if (typeof state === "string") {
        error = state;
        return;
      }
      await onLoaded(state);
      resetAndClose();
    } catch (err: unknown) {
      error =
        err instanceof Error
          ? err.message
          : typeof err === "string"
            ? err
            : m.menu_load_game_state_read_failed();
    } finally {
      loading = false;
    }
  }

  function handleFileChange(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (file) void handleLoad(file);
  }

  function tabClass(active: boolean): string {
    return `flex-1 py-2 text-sm font-medium transition-colors ${
      active
        ? "border-b-2 border-amber-400 text-amber-100"
        : "border-b border-white/10 text-white/40 hover:text-white/70"
    }`;
  }
</script>

{#if open}
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
    role="presentation"
    onclick={loading ? undefined : resetAndClose}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label={m.menu_load_state_title()}
      tabindex="-1"
      class="flex w-[95vw] max-w-md flex-col gap-4 rounded-2xl border border-slate-600/40 bg-slate-800/95 p-6 shadow-2xl"
      style="box-shadow: 0 0 40px rgba(0,0,0,0.5), 0 0 80px rgba(0,0,0,0.3);"
      onclick={(e) => e.stopPropagation()}
    >
      <h2 class="text-center text-xl font-bold text-white">{m.menu_load_state_title()}</h2>
      <p class="-mt-2 text-center text-sm text-white/50">{m.menu_load_state_subtitle()}</p>

      <!-- Tabs -->
      <div class="flex">
        <button type="button" class={tabClass(tab === "paste")} onclick={() => (tab = "paste")}>
          {m.menu_load_state_tab_paste()}
        </button>
        <button type="button" class={tabClass(tab === "file")} onclick={() => (tab = "file")}>
          {m.menu_load_state_tab_file()}
        </button>
      </div>

      {#if tab === "paste"}
        <div class="flex flex-col gap-3">
          <textarea
            bind:value={pasteText}
            placeholder={m.menu_load_state_paste_placeholder()}
            rows="10"
            class="resize-none rounded-xl border border-white/25 bg-white/8 px-3 py-2 font-mono text-xs leading-relaxed text-white placeholder-white/20 outline-none backdrop-blur-sm focus:border-amber-300/70"
          ></textarea>
          <button
            type="button"
            onclick={() => void handleLoad(pasteText)}
            disabled={loading || !pasteText.trim()}
            class={menuButtonClass({
              tone: "amber",
              size: "md",
              disabled: loading || !pasteText.trim(),
              className: "w-full font-bold",
            })}
          >
            {m.menu_load_state_load()}
          </button>
        </div>
      {:else}
        <div class="flex flex-col items-center gap-4 py-4">
          <p class="text-sm text-white/50">{m.menu_load_state_file_supports()}</p>
          <button
            type="button"
            onclick={() => fileInputEl?.click()}
            disabled={loading}
            class={menuButtonClass({
              tone: "amber",
              size: "lg",
              disabled: loading,
              className: "w-full font-bold",
            })}
          >
            {m.menu_load_state_choose_file()}
          </button>
          <input
            bind:this={fileInputEl}
            type="file"
            accept=".json,.txt,.zip,application/json,text/plain,application/zip"
            onchange={handleFileChange}
            disabled={loading}
            class="hidden"
          />
        </div>
      {/if}

      {#if error}
        <div role="alert" class="rounded-lg bg-red-900/50 px-3 py-2 text-center text-xs text-red-300">
          {error}
        </div>
      {/if}

      <button
        type="button"
        onclick={resetAndClose}
        disabled={loading}
        class="text-sm text-white/40 transition-colors hover:text-white/70"
      >
        {m.cmn_cancel()}
      </button>
    </div>
  </div>
{/if}
