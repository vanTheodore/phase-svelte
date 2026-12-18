<script lang="ts">
  import i18n from '../../../../client/src/i18n/core';
  let { mechanics, variant = 'overlay' }: { mechanics?: string[]; variant?: 'overlay' | 'corner' } = $props();
  let language = $state(i18n.language);
  $effect(() => { const change = (value: string) => { language = value; }; i18n.on('languageChanged', change); return () => { i18n.off('languageChanged', change); }; });
  let label = $derived.by(() => { language; return i18n.t('card.unimplemented', { ns: 'game', mechanics: mechanics?.join(', ') ?? '' }); });
  const variants = { overlay: 'absolute top-0.5 left-0.5 text-[8px] px-0.5 rounded-sm leading-tight', corner: 'absolute -bottom-2 -right-2 z-10 text-[11px] px-2 py-0.5 rounded-full shadow-md' };
</script>
{#if mechanics?.length}<span class={`game-scaled-chrome ${variants[variant]} bg-amber-500 font-bold text-black`} title={label} aria-label={label} data-testid="unimplemented-mechanics-badge">!</span>{/if}
