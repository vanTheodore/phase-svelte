<script lang="ts">
  import { onMount } from 'svelte';
  import { profileReplacementGeneration } from '../../../../client/src/constants/storage';
  import { MAX_IMPORT_BYTES, prepareLocalImport, saveLocalImport } from './importDeck';

  let { t }: { t: (key: string, options?: Record<string, unknown>) => string } = $props();
  let mode = $state<'paste' | 'file'>('paste'), text = $state(''), name = $state('');
  let file = $state<File | null>(null), busy = $state(false), error = $state(''), message = $state('');
  let alive = false, generation = 0;
  onMount(() => { alive = true; return () => { alive = false; generation++; }; });

  async function submit() {
    if (busy || (mode === 'paste' ? !text.trim() : !file)) return;
    const current = ++generation, profile = profileReplacementGeneration();
    const selected = file, input = text, requestedName = name, selectedMode = mode;
    busy = true; error = ''; message = '';
    try {
      if (selectedMode === 'file' && selected!.size > MAX_IMPORT_BYTES) throw new Error('Deck file exceeds the 1 MiB import limit.');
      const content = selectedMode === 'file' ? await selected!.text() : input;
      const fallback = selectedMode === 'file' ? selected!.name.replace(/\.(dck|dec|txt)$/i, '').trim() : undefined;
      const prepared = await prepareLocalImport(content, requestedName, fallback);
      const saved = await saveLocalImport(prepared.name, prepared.deck, profile, () => alive && generation === current);
      if (alive && generation === current) {
        message = t('importDeck.importedSuccessDescription', { name: saved });
        text = ''; name = ''; file = null;
        const inputElement = document.getElementById('local-deck-file') as HTMLInputElement | null;
        if (inputElement) inputElement.value = '';
      }
    } catch (e) { if (alive && generation === current) error = e instanceof Error ? e.message : String(e); }
    finally { if (alive && generation === current) busy = false; }
  }
</script>

<details class="mt-5 rounded border border-white/20 bg-stone-900/60 p-4">
  <summary class="cursor-pointer font-semibold">{t('importDeck.title')}</summary>
  <form class="mt-3 grid max-w-2xl gap-3" onsubmit={event => { event.preventDefault(); void submit(); }}>
    <p class="text-sm text-fg-muted">{t('importDeck.fileSupports')} · Maximum 1 MiB. URL and Oathbreaker setup are not yet available. Name normalization and commander inference are best effort and require the card database; review your imported deck.</p>
    <fieldset class="flex gap-4" disabled={busy}>
      <label><input type="radio" bind:group={mode} value="paste" /> {t('importDeck.tabPaste')}</label>
      <label><input type="radio" bind:group={mode} value="file" /> {t('importDeck.tabFile')}</label>
    </fieldset>
    <label class="grid gap-1 text-sm">{t('importDeck.deckNamePlaceholder')} <input class="rounded border border-white/30 bg-slate-950 p-2" type="text" bind:value={name} disabled={busy} /></label>
    {#if mode === 'paste'}
      <label class="grid gap-1 text-sm">{t('importDeck.tabPaste')}<textarea class="rounded border border-white/30 bg-slate-950 p-2 font-mono" rows="8" bind:value={text} disabled={busy} placeholder="4 Forest&#10;4 Island"></textarea></label>
    {:else}
      <label class="grid gap-1 text-sm">{t('importDeck.chooseFile')}<input id="local-deck-file" type="file" accept=".dck,.dec,.txt" disabled={busy} onchange={event => { file = event.currentTarget.files?.[0] ?? null; }} /></label>
    {/if}
    {#if error}<p role="alert" class="text-red-300">{error}</p>{/if}
    {#if message}<p role="status" class="text-emerald-200">{message}</p>{/if}
    <button class="w-fit rounded border border-amber-400/40 bg-amber-700/40 px-4 py-2 disabled:opacity-40" disabled={busy || (mode === 'paste' ? !text.trim() : !file)}>{busy ? t('importDeck.importing') : t('importDeck.import')}</button>
  </form>
</details>
