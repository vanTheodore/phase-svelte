<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import i18n from '../../../../client/src/i18n/core';
  let { children }: { children: Snippet } = $props();
  let language = $state(i18n.language);
  $effect(() => {
    const changed = (value: string) => { language = value; };
    i18n.on('languageChanged', changed);
    return () => { i18n.off('languageChanged', changed); };
  });
  const nav = [{ key: 'home', path: '/', icon: 'home' }, { key: 'play', path: '/game', icon: 'play' }, { key: 'decks', path: '/my-decks', icon: 'decks' }] as const;
  let label = $derived.by(() => { language; return i18n.t('nav.label', { ns: 'menu' }); });
  function text(key: string) { language; return i18n.t(`nav.${key}`, { ns: 'menu' }); }
</script>

<div class="menu-scene relative flex min-h-screen flex-col overflow-x-clip">
  <div class="menu-scene__vignette"></div>
  <div class="menu-scene__sigil menu-scene__sigil--left"></div>
  <div class="menu-scene__sigil menu-scene__sigil--right"></div>
  <div class="menu-scene__haze"></div>
  <div class="relative z-10 flex min-h-screen">
    <nav aria-label={label} class="sticky top-0 z-30 hidden h-[100dvh] w-[96px] shrink-0 self-start flex-col items-center gap-2 overflow-y-auto border-r border-white/[0.08] bg-[linear-gradient(180deg,rgba(9,14,27,0.94),rgba(4,7,17,0.90))] px-2 py-[18px] shadow-[8px_0_28px_rgba(0,0,0,0.12)] backdrop-blur-xl min-[820px]:flex">
      <a href="/" aria-label={text('home')} class="mb-2.5 flex h-14 w-full items-center justify-center rounded-[10px] border border-white/[0.08] bg-white/[0.025] hover:bg-white/[0.05]"><img src="/logo_only.webp" alt="phase.rs" class="w-10" /></a>
      <div class="flex w-full flex-col gap-1">
        {#each nav as item (item.key)}
          <a href={item.path} aria-current={page.url.pathname === item.path ? 'page' : undefined} class={`group relative flex flex-col items-center gap-1.5 rounded-[9px] border px-1 py-[11px] transition-colors ${page.url.pathname === item.path ? 'border-white/[0.10] bg-white/[0.065] text-fg' : 'border-transparent text-fg-meta hover:border-white/[0.08] hover:bg-white/[0.035] hover:text-slate-300'}`}>
            <img src={`/icons/sections/${item.icon}.png`} alt="" aria-hidden="true" class="h-7 w-7 opacity-50 group-hover:opacity-100" /><span class="text-[10.5px] font-semibold tracking-[0.02em]">{text(item.key)}</span>
          </a>
        {/each}
      </div>
    </nav>
    <div class="flex min-h-0 min-w-0 flex-1 flex-col">
      <div data-shell-top-row class="pointer-events-none sticky top-0 z-30 min-h-[calc(env(safe-area-inset-top)+44px)] min-[820px]:min-h-[calc(env(safe-area-inset-top)+56px)]"></div>
      <main class="shell-content min-h-0 min-w-0 flex-1 max-[820px]:pb-[76px]">{@render children()}</main>
    </div>
  </div>
  <nav aria-label={label} class="fixed inset-x-0 bottom-0 z-50 flex items-stretch justify-around gap-0.5 border-t border-hairline-strong bg-[rgba(6,10,22,0.96)] px-1.5 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] min-[820px]:hidden">
    {#each nav as item (item.key)}
      <a href={item.path} aria-current={page.url.pathname === item.path ? 'page' : undefined} class={`flex flex-1 flex-col items-center gap-1 rounded-[8px] border px-0.5 py-1.5 text-[10.5px] font-semibold ${page.url.pathname === item.path ? 'border-white/12 bg-slate-900 text-white' : 'border-transparent text-fg-meta'}`}><img src={`/icons/sections/${item.icon}.png`} alt="" aria-hidden="true" class="h-7 w-7 opacity-50" /><span>{text(item.key)}</span></a>
    {/each}
  </nav>
</div>
