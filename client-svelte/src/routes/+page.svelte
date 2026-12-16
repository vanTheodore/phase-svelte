<script lang="ts">
  import i18n from '../../../client/src/i18n/core';
  import MenuActionTile from '../lib/menu/MenuActionTile.svelte';
  let language = $state(i18n.language);
  $effect(() => {
    const changed = (value: string) => { language = value; };
    i18n.on('languageChanged', changed);
    return () => { i18n.off('languageChanged', changed); };
  });
  function text(key: string) { language; return i18n.t(key, { ns: 'menu' }); }
</script>
<svelte:head><title>Phase</title></svelte:head>
<div class="relative z-10 mx-auto flex w-full max-w-[1180px] flex-col justify-start px-6 py-9 lg:px-9">
  <div class="flex flex-col items-start gap-8">
    <section class="flex w-full flex-col items-start">
      <img src="/wordmark.webp" alt="phase.rs" class="h-10 w-auto drop-shadow-[0_0_16px_rgba(251,146,60,0.25)]" />
      <h1 class="sr-only">Phase</h1>
      <p class="mt-3 max-w-xl text-[1.02rem] leading-relaxed text-fg-muted">{text('home.dashboard.tagline')}</p>
    </section>
    <div class="grid w-full grid-cols-1 gap-4 min-[680px]:grid-cols-3">
      <MenuActionTile title={text('home.setup.title')} description={text('home.setup.description')} enterLabel={text('home.dashboard.enter')} href="/game" />
    </div>
    <a href="/my-decks" class="rounded-card border border-hairline p-5 text-fg surface-card hover:border-hairline-hover">{text('home.decks.title')} <span class="text-fg-muted">— {text('home.decks.description')}</span></a>
    <a href="/foundation" class="text-xs text-fg-meta">Migration status</a>
  </div>
</div>
