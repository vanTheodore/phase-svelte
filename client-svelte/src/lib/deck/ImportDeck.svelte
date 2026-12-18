<script lang="ts">
  import { onMount } from 'svelte';
  import { beforeNavigate } from '$app/navigation';
  import { profileReplacementGeneration } from '../../../../client/src/constants/storage';
  import { assignOathbreakerSlots, type ParsedDeck } from '../../../../client/src/services/deckParser';
  import { MAX_IMPORT_BYTES, prepareLocalImport, saveLocalImport } from './importDeck';
  import { oathbreakerCandidates, signatureCandidates, initialSignature } from './oathbreaker';
  import { fetchRemoteDeck } from './remoteImport';

  let { t }: { t: (key: string, options?: Record<string, unknown>) => string } = $props();
  let mode = $state<'paste' | 'file' | 'url'>('paste'), text = $state(''), name = $state('');
  let url = $state(''), service = $state(''), oath = $state(false);
  let file = $state<File | null>(null), busy = $state(false), error = $state(''), message = $state('');
  type Pending = { name: string; deck: ParsedDeck; profile: number; candidates: string[]; spells: string[]; selected: string; spell: string };
  let pending = $state<Pending | null>(null);
  let alive = false, generation = 0, controller: AbortController | null = null;
  function cancel() { generation++; controller?.abort(); controller = null; busy = false; pending = null; error = ''; }
  beforeNavigate(() => { if (alive) cancel(); });
  onMount(() => { alive = true; return () => { alive = false; cancel(); }; });
  function current(id: number, profile: number) {
    if (!alive || generation !== id) return false;
    if (profileReplacementGeneration() !== profile) throw new Error('Profile changed during import. Try again.');
    return true;
  }
  async function persist(deckName: string, deck: ParsedDeck & { format?: 'Oathbreaker' }, profile: number, id: number) {
    const saved = await saveLocalImport(deckName, deck, profile, () => alive && generation === id);
    if (current(id, profile)) {
      message = t('importDeck.importedSuccessDescription', { name: saved });
      text = ''; name = ''; file = null; pending = null;
      const inputElement = document.getElementById('local-deck-file') as HTMLInputElement | null;
      if (inputElement) inputElement.value = '';
    }
  }
  async function submit() {
    if (busy || (mode === 'paste' ? !text.trim() : mode === 'file' ? !file : !url.trim())) return;
    const id = ++generation, profile = profileReplacementGeneration();
    const selected = file, input = text, requestedName = name, selectedMode = mode, importOath = oath;
    controller = new AbortController(); busy = true; error = ''; message = '';
    try {
      if (selectedMode === 'file' && selected!.size > MAX_IMPORT_BYTES) throw new Error('Deck file exceeds the 1 MiB import limit.');
      const content = selectedMode === 'file' ? await selected!.text() : selectedMode === 'url' ? await fetchRemoteDeck(url, service, controller.signal) : input;
      if (!current(id, profile)) return;
      const fallback = selectedMode === 'file' ? selected!.name.replace(/\.(dck|dec|txt)$/i, '').trim() : undefined;
      const prepared = await prepareLocalImport(content, requestedName, fallback);
      if (!current(id, profile)) return;
      if (!importOath) { await persist(prepared.name, prepared.deck, profile, id); return; }
      const candidates = await oathbreakerCandidates(prepared.deck, () => current(id, profile));
      if (!current(id, profile)) return;
      if (!candidates.length) throw new Error(t('importDeck.errorNoOathbreaker'));
      const chosen = candidates.length === 1 ? candidates[0] : '';
      const spells = chosen ? await signatureCandidates(prepared.deck, chosen) : [];
      if (!current(id, profile)) return;
      if (chosen && !spells.length) throw new Error(t('importDeck.errorNoSignatureSpell'));
      pending = { ...prepared, profile, candidates, spells, selected: chosen, spell: initialSignature(prepared.deck, spells) };
    } catch (e) { if (alive && generation === id) error = e instanceof Error ? e.message : String(e); }
    finally { if (alive && generation === id) { busy = false; controller = null; } }
  }
  async function choose(value: string) {
    if (!pending || busy) return;
    const stage = pending, id = ++generation; busy = true; error = '';
    stage.selected = value; stage.spells = []; stage.spell = '';
    try {
      const spells = value ? await signatureCandidates(stage.deck, value) : [];
      if (!current(id, stage.profile)) return;
      stage.spells = spells; stage.spell = initialSignature(stage.deck, spells);
      if (value && !spells.length) error = t('importDeck.errorNoSignatureSpell');
    } catch (e) { if (alive && generation === id) error = e instanceof Error ? e.message : String(e); }
    finally { if (alive && generation === id) busy = false; }
  }
  async function confirm() {
    if (!pending || busy || !pending.candidates.includes(pending.selected) || !pending.spells.includes(pending.spell)) return;
    const stage = pending, id = ++generation; busy = true; error = '';
    try { await persist(stage.name, { ...assignOathbreakerSlots(stage.deck, stage.selected, stage.spell), format: 'Oathbreaker' }, stage.profile, id); }
    catch (e) { if (alive && generation === id) error = e instanceof Error ? e.message : String(e); }
    finally { if (alive && generation === id) busy = false; }
  }
</script>

<details class="mt-5 rounded border border-white/20 bg-stone-900/60 p-4" ontoggle={event => { if (!event.currentTarget.open) cancel(); }}>
  <summary class="cursor-pointer font-semibold">{t('importDeck.title')}</summary>
  <form class="mt-3 grid max-w-2xl gap-3" onsubmit={event => { event.preventDefault(); void (pending ? confirm() : submit()); }}>
    <p class="text-sm text-fg-muted">{t('importDeck.fileSupports')} · Maximum 1 MiB. Name normalization and commander inference are best effort and require the card database; review your imported deck.</p>
    {#if pending}
      <label class="grid gap-1 text-sm">{t('importDeck.chooseOathbreaker')}<select class="rounded border border-white/30 bg-slate-950 p-2" value={pending.selected} disabled={busy} onchange={event => void choose(event.currentTarget.value)}><option value="">{t('importDeck.chooseOathbreaker')}</option>{#each pending.candidates as candidate}<option value={candidate}>{candidate}</option>{/each}</select></label>
      <label class="grid gap-1 text-sm">{t('importDeck.chooseSignatureSpell')}<select class="rounded border border-white/30 bg-slate-950 p-2" bind:value={pending.spell} disabled={busy || !pending.selected}><option value="">{t('importDeck.chooseSignatureSpell')}</option>{#each pending.spells as spell}<option value={spell}>{spell}</option>{/each}</select></label>
      <button type="button" class="w-fit underline" onclick={cancel}>Cancel setup</button>
    {:else}
      <fieldset class="flex gap-4" disabled={busy}>
        <label><input type="radio" bind:group={mode} value="paste" /> {t('importDeck.tabPaste')}</label>
        <label><input type="radio" bind:group={mode} value="file" /> {t('importDeck.tabFile')}</label>
        <label><input type="radio" bind:group={mode} value="url" /> URL</label>
      </fieldset>
      <label class="grid gap-1 text-sm">{t('importDeck.deckNamePlaceholder')} <input class="rounded border border-white/30 bg-slate-950 p-2" type="text" bind:value={name} disabled={busy} /></label>
      <label><input type="checkbox" bind:checked={oath} disabled={busy} /> {t('importDeck.importAsOathbreaker')}</label>
      {#if mode === 'paste'}
        <label class="grid gap-1 text-sm">{t('importDeck.tabPaste')}<textarea class="rounded border border-white/30 bg-slate-950 p-2 font-mono" rows="8" bind:value={text} disabled={busy} placeholder="4 Forest&#10;4 Island"></textarea></label>
      {:else if mode === 'file'}
        <label class="grid gap-1 text-sm">{t('importDeck.chooseFile')}<input id="local-deck-file" type="file" accept=".dck,.dec,.txt" disabled={busy} onchange={event => { file = event.currentTarget.files?.[0] ?? null; }} /></label>
      {:else}
        <p class="text-sm text-fg-muted">No service is configured by default. Import sends the deck URL to the service you specify; use only a service you trust. It must implement /import-deck and allow this site via CORS.</p>
        <label class="grid gap-1 text-sm">Import service base URL<input class="rounded border border-white/30 bg-slate-950 p-2" type="text" bind:value={service} disabled={busy} placeholder="https://your-service.example" /></label>
        <label class="grid gap-1 text-sm">Deck URL<input class="rounded border border-white/30 bg-slate-950 p-2" type="text" bind:value={url} disabled={busy} /></label>
      {/if}
    {/if}
    {#if error}<p role="alert" class="text-red-300">{error}</p>{/if}
    {#if message}<p role="status" class="text-emerald-200">{message}</p>{/if}
    <button class="w-fit rounded border border-amber-400/40 bg-amber-700/40 px-4 py-2 disabled:opacity-40" disabled={busy || (pending ? !pending.selected || !pending.spell : mode === 'paste' ? !text.trim() : mode === 'file' ? !file : !url.trim() || !service.trim())}>{busy ? t('importDeck.importing') : pending ? t('importDeck.confirmOathbreakerImport') : t('importDeck.import')}</button>
    {#if busy}<button type="button" class="w-fit underline" onclick={cancel}>Cancel import</button>{/if}
  </form>
</details>
