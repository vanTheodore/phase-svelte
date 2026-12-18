<script lang="ts">
  import { untrack } from 'svelte';
  import type { LifeBarModel } from '../../../../client/src/viewmodel/lifeBar';
  let { model, className = '' }: { model: LifeBarModel; className?: string } = $props();
  let over = $state<HTMLElement>();
  let previousLayer = $state(untrack(() => model.layer));
  let previousColor = $state(untrack(() => model.overColor));
  let fits = $state(true);
  $effect(() => { const update = () => { fits = innerWidth >= 700 && innerHeight >= (innerWidth < 1024 ? 700 : 510); }; window.addEventListener('resize', update); update(); return () => window.removeEventListener('resize', update); });
  let retainedColor = $derived(model.overColor ?? previousColor);
  $effect(() => { if (model.overColor !== null) previousColor = model.overColor; });
  $effect.pre(() => {
    const layer = model.layer; const percent = model.overPercent; const was = previousLayer;
    previousLayer = layer;
    if (!over || layer === was || layer === 0) return;
    over.style.transition = 'none'; over.style.width = layer > was ? '0%' : '100%';
    void over.offsetWidth; over.style.transition = ''; over.style.width = `${percent}%`;
  });
</script>
{#if fits}<div aria-hidden="true" class={`life-bar ${className}`} data-life-bar="">
  <i class="life-bar-ghost" style:width={`${model.ghostPercent}%`}></i><i class={`life-bar-now ${model.baseClass}`} style:width={`${model.fillPercent}%`}></i><i class="life-bar-under" style:width={`${model.underPercent}%`} style:background-color={model.underColor ?? undefined}></i><i bind:this={over} class="life-bar-over" style:width={`${model.overPercent}%`} style:background-color={retainedColor ?? undefined} style:box-shadow={retainedColor ? `0 0 8px ${retainedColor}` : undefined}></i>
</div>{/if}
