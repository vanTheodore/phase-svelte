<script lang="ts">
  import type { Keyword } from '../../../../client/src/adapter/types';
  import { getKeywordDetail, getKeywordDisplayText, getKeywordIconClass, getKeywordName, getKeywordReminderText, isGrantedKeyword, sortKeywords } from '../../../../client/src/viewmodel/keywordProps';
  import { KEYWORD_STRIP_GEOMETRY as geometry } from '../../../../client/src/components/board/tapGeometry';
  import ManaFontIcon from '../icons/ManaFontIcon.svelte';
  import i18n from '../../../../client/src/i18n/core';
  let { keywords, baseKeywords, sourceByKeyword, badgeSize, maxVisible }: { keywords: Keyword[]; baseKeywords: Keyword[]; sourceByKeyword?: Map<string, string>; badgeSize: string; maxVisible: number } = $props();
  let language = $state(i18n.language);
  $effect(() => { const change = (value: string) => { language = value; }; i18n.on('languageChanged', change); return () => { i18n.off('languageChanged', change); }; });
  let items = $derived.by(() => { language; return sortKeywords(keywords).map(kw => { const name = getKeywordName(kw); return { name, detail: getKeywordDetail(kw), text: getKeywordDisplayText(kw), iconClass: getKeywordIconClass(kw), granted: isGrantedKeyword(kw, baseKeywords), source: sourceByKeyword?.get(name), reminder: getKeywordReminderText(kw) }; }); });
  let shown = $derived(items.length > maxVisible ? items.slice(0, maxVisible - 1) : items);
  let hidden = $derived(items.length > maxVisible ? items.slice(maxVisible - 1) : []);
  const badge = 'pointer-events-[var(--tap-through-events,auto)] relative flex h-[1em] w-[1em] items-center justify-center rounded-[0.16em] bg-black/80 shadow-md ring-1';
  function abbrev(name: string) { const words = name.split(/\s+/).filter(Boolean); return words.length > 1 ? words.map(w => w[0]).join('').slice(0, 3).toUpperCase() : name.slice(0, 2).toUpperCase(); }
</script>
{#if items.length}<div class="pointer-events-none absolute left-0 z-30 flex flex-col" style:font-size={badgeSize} style:top={`${geometry.top * 100}%`} style:transform={`translateX(-${geometry.leftOverlap * 100}%)`} style:gap={`${geometry.gap}em`}>
  {#each shown as item, i (i)}<span title={[item.source ? `${item.text} — from ${item.source}` : item.text, item.reminder].filter(Boolean).join('\n')} class={`${badge} ${item.granted ? 'ring-indigo-300/80 text-indigo-100' : 'ring-white/25 text-white'}`} data-keyword-badge="">
    {#if item.iconClass}<ManaFontIcon iconClass={item.iconClass} fallbackText={abbrev(item.name)} label={item.reminder ?? item.text} style="font-size:0.72em" />{:else}<span class="font-bold leading-none" style="font-size:0.46em">{abbrev(item.name)}</span>{/if}
    {#if item.detail}<span class="absolute rounded-[0.1em] bg-black px-[0.08em] font-bold leading-none ring-1 ring-white/20" style:font-size={`${geometry.detailFontScale}em`} style:right={`-${geometry.detailOffset}em`} style:bottom={`-${geometry.detailOffset}em`}>{item.detail}</span>{/if}
  </span>{/each}
  {#if hidden.length}<span title={hidden.map(item => item.text).join('\n')} class={`${badge} text-white ring-white/30`} data-keyword-badge=""><span class="font-bold leading-none" style="font-size:0.46em">+{hidden.length}</span></span>{/if}
</div>{/if}
