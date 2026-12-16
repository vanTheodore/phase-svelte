<script lang="ts">
  import { subscribeManaFont, getManaFontReady } from '../../../../client/src/components/icons/manaFontReady';
  let { iconClass, size, label, fallbackText, className = '', style = '' }: { iconClass: string; size?: 'xs' | 'sm' | 'md' | 'lg'; label?: string; fallbackText: string; className?: string; style?: string } = $props();
  const sizes = { xs: 'text-xs', sm: 'text-sm', md: 'text-base', lg: 'text-lg' };
  let ready = $state(getManaFontReady());
  $effect(() => { const unsubscribe = subscribeManaFont(() => { ready = getManaFontReady(); }); ready = getManaFontReady(); return unsubscribe; });
</script>
{#if ready}<i class={['ms', iconClass, size ? sizes[size] : '', className].filter(Boolean).join(' ')} {style} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}></i>{:else}<span class={[size ? sizes[size] : '', className].filter(Boolean).join(' ')} {style} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>{fallbackText}</span>{/if}
