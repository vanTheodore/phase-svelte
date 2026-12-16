<script lang="ts">
  import RichLabel from '../mana/RichLabel.svelte';
  import i18n from '../../../../client/src/i18n/core';
  type Variant = 'artCrop' | 'fullCard' | 'preview' | 'peek';
  let { name, oracleText, className, style = '', variant = 'fullCard', nameFontPx, onReload }: { name: string; oracleText?: string; className: string; style?: string; variant?: Variant; nameFontPx?: number; onReload?: () => void } = $props();
  const variants = {
    artCrop: { tile: 'p-1', body: 'game-scaled-chrome justify-center', name: 'text-[9px] font-semibold text-gray-100 leading-tight text-center break-words', rules: null, size: 'xs' },
    fullCard: { tile: 'p-2', body: 'game-scaled-chrome', name: 'text-xs font-semibold text-gray-100 mb-1 truncate', rules: 'text-[10px] text-gray-300 whitespace-pre-wrap leading-tight overflow-hidden', size: 'xs' },
    preview: { tile: 'p-4', body: '', name: 'text-base font-semibold text-gray-100 mb-2', rules: 'min-h-0 flex-1 overflow-y-auto overscroll-contain text-sm text-gray-300 whitespace-pre-wrap leading-snug', size: 'sm' },
    peek: { tile: 'p-4', body: '', name: 'text-base font-semibold text-gray-100 mb-2', rules: 'text-sm text-gray-300 whitespace-pre-wrap leading-snug overflow-hidden', size: 'sm' },
  } as const;
  let classes = $derived(variants[variant]);
  let language = $state(i18n.language);
  $effect(() => { const change = (value: string) => { language = value; }; i18n.on('languageChanged', change); return () => { i18n.off('languageChanged', change); }; });
  let reloadLabel = $derived.by(() => { language; return i18n.t('card.reloadArt', { ns: 'game' }); });
</script>
<div class={`${className} bg-gray-800 shadow-md overflow-hidden flex flex-col ${classes.tile}`} {style} data-testid="card-art-fallback">
  <div class={`flex min-h-0 flex-1 flex-col overflow-hidden ${nameFontPx ? classes.body.replace('game-scaled-chrome', '') : classes.body}`}>
    <div role="img" aria-label={name} class={classes.name} style:font-size={nameFontPx ? `${nameFontPx}px` : undefined}>{name}</div>
    {#if classes.rules && oracleText}
      <div class={`${nameFontPx && classes.body.includes('game-scaled-chrome') ? 'game-scaled-chrome ' : ''}${classes.rules}`}><RichLabel text={oracleText} size={classes.size} /></div>
    {/if}
  </div>
  {#if onReload}<button type="button" onpointerdown={(event) => event.stopPropagation()} onclick={(event) => { event.stopPropagation(); onReload?.(); }} class="mt-2 min-h-11 w-full shrink-0 rounded-md bg-black/40 px-3 text-sm font-semibold leading-tight text-gray-100 ring-1 ring-white/20 hover:bg-black/60">{reloadLabel}</button>{/if}
</div>
