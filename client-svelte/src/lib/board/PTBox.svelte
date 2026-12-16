<script lang="ts">
  import type { PTDisplay, PTColor } from '../../../../client/src/viewmodel/cardProps';
  import { formatPTDelta, type PTContribution } from '../../../../client/src/viewmodel/attribution';

  let { ptDisplay, position = 'right', ptSources, basePower, baseToughness }: {
    ptDisplay: PTDisplay;
    position?: 'left' | 'right';
    ptSources?: PTContribution[];
    basePower?: number | null;
    baseToughness?: number | null;
  } = $props();
  const colors: Record<PTColor, string> = { green: 'text-green-400', red: 'text-red-400', white: 'text-white' };
  let title = $derived(ptSources?.length
    ? [`${ptDisplay.power}/${ptDisplay.toughness}${basePower != null && baseToughness != null ? ` (base ${basePower}/${baseToughness})` : ''}`,
       ...ptSources.map(source => `${formatPTDelta(source)} from ${source.sourceName}`)].join('\n')
    : undefined);
</script>
<div class={`absolute bottom-0 z-20 flex items-center gap-px bg-black/80 font-bold leading-none ${position === 'left' ? 'left-0 rounded-tr' : 'right-0 rounded-tl'}`}
  {title}
  style:font-size="clamp(8px, calc(var(--card-h, 88px) * 0.095), calc(12px * var(--screen-scale)))"
  style:padding-inline="clamp(3px, calc(var(--card-w, 63px) * 0.055), calc(6px * var(--screen-scale)))"
  style:padding-block="clamp(1px, calc(var(--card-h, 88px) * 0.012), calc(2px * var(--screen-scale)))">
  <span class={colors[ptDisplay.powerColor]}>{ptDisplay.power}</span><span class="text-gray-400">/</span><span class={colors[ptDisplay.toughnessColor]}>{ptDisplay.toughness}</span>
</div>
