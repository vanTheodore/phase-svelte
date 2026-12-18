<script lang="ts">
  import { onDestroy } from 'svelte';
  import i18n from '../../../../client/src/i18n/core';
  import { exportDeck, parsedDeckHasCards, type ExportFormat, type ParsedDeck } from '../../../../client/src/services/deckParser';
  import { copyText } from '../../../../client/src/services/copyText';
  import { focusDialog } from '../dialog/focusDialog';

  let { deck, language }: { deck: ParsedDeck; language: string } = $props();
  let open = $state(false);
  let format = $state<ExportFormat>('dck');
  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;
  let text = $derived(open ? exportDeck(deck, format) : '');
  const t = (key: string) => { language; return i18n.t(`deckList.${key}`, { ns: 'deck-builder' }); };
  const clear = () => { clearTimeout(timer); timer = undefined; copied = false; };
  function close() { generation++; clear(); open = false; }
  function selectFormat(value: ExportFormat) { generation++; clear(); format = value; }
  async function copy() {
    const captured = text, owner = generation;
    if (!await copyText(captured) || !open || generation !== owner || text !== captured) return;
    clear(); copied = true; timer = setTimeout(() => { copied = false; timer = undefined; }, 2000);
  }
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    try { const a = document.createElement('a'); a.href = url; a.download = format === 'mtga' ? 'deck.txt' : 'deck.dck'; a.click(); }
    finally { URL.revokeObjectURL(url); }
  }
  onDestroy(() => { generation++; clear(); });
</script>
<button type="button" aria-label={t('exportTitle')} title={t('exportTitle')} disabled={!parsedDeckHasCards(deck)} onclick={() => open = true} class="rounded border border-white/20 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-40">{t('export')}</button>
{#if open}
  <div class="fixed inset-0 z-[100] flex items-stretch bg-black/70 lg:items-center lg:justify-center lg:px-4 lg:py-6" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div role="dialog" aria-modal="true" aria-labelledby="export-title" tabindex="-1" use:focusDialog onkeydown={(event) => { if (event.key === 'Escape') close(); }} class="relative flex h-full w-full max-w-md flex-col overflow-hidden bg-[#0b1020] pt-[env(safe-area-inset-top)] shadow-[0_18px_48px_rgba(0,0,0,0.48)] lg:h-auto lg:max-h-[calc(100vh_-_3rem_-_env(safe-area-inset-top)_-_env(safe-area-inset-bottom))] lg:rounded-[12px] lg:border lg:border-white/10 lg:pt-0">
      <div class="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-4 lg:gap-4 lg:px-6 lg:py-5"><div class="min-w-0"><div class="text-[0.62rem] uppercase tracking-[0.22em] text-slate-500 lg:text-[0.68rem]">{i18n.t('modal.defaultEyebrow', { ns: 'common' })}</div><h2 id="export-title" class="mt-1 text-lg font-semibold text-white lg:text-xl">{t('exportModalTitle')}</h2></div><button type="button" aria-label={i18n.t('actions.closeNamed', { ns: 'common', name: t('exportModalTitle') })} onclick={close} class="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-white/10 bg-slate-950/80 text-slate-400 lg:h-11 lg:w-11"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4 lg:h-5 lg:w-5"><path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 0 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" /></svg></button></div>
      <div class="thin-scrollbar min-h-0 flex-1 overflow-y-auto p-6 pb-[calc(1rem_+_env(safe-area-inset-bottom))] lg:pb-6">
      <div class="mb-3 flex justify-end gap-1 text-xs"><button type="button" aria-pressed={format === 'dck'} class:active={format === 'dck'} class="rounded bg-gray-800 px-2 py-1" onclick={() => selectFormat('dck')}>.dck</button><button type="button" aria-pressed={format === 'mtga'} class:active={format === 'mtga'} class="rounded bg-gray-800 px-2 py-1" onclick={() => selectFormat('mtga')}>MTGA</button></div>
      <textarea aria-label={t('exportModalTitle')} value={text} readonly rows="12" onfocus={(event) => event.currentTarget.select()} class="mb-3 w-full rounded border border-gray-700 bg-gray-800 px-3 py-2 font-mono text-sm text-white"></textarea>
      <div class="flex justify-between gap-2"><button type="button" onclick={download} class="rounded bg-gray-700 px-3 py-2 text-xs">{t('saveToFile')}</button><div class="flex gap-2"><button type="button" onclick={close} class="rounded bg-gray-700 px-3 py-2 text-xs">{i18n.t('actions.close', { ns: 'common' })}</button><button type="button" onclick={copy} class="rounded bg-blue-600 px-3 py-2 text-xs">{copied ? t('copied') : t('copy')}</button></div></div>
      </div>
    </div>
  </div>
{/if}
<style>.active { background: #4b5563; color: white; }</style>
