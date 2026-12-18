<script lang="ts">
  import type { StackEntry, StackEntryDisplay } from '../../../../client/src/adapter/types';
  import { stackArcData } from '../../../../client/src/components/stack/stackArcModel';
  import { getArcPath } from '../../../../client/src/components/targeting/arcPath';
  import { visibleRect } from '../../../../client/src/utils/visibleRect';
  import { preferencesStore } from '../../../../client/src/stores/preferencesStoreCore';
  import { toReadable } from '../zustand-readable';

  let { stack, details, inspected = null }: { stack: StackEntry[]; details: Record<string, StackEntryDisplay>; inspected?: number | null } = $props();
  const preferences = toReadable(preferencesStore);
  const uid = $props.id();
  let geometries = $state<Record<string, string>>({});
  let arcs = $derived(stackArcData(stack, details, new Map(stack.map(entry => [entry.id, entry.id]))));
  let active = $derived(inspected ?? stack.at(-1)?.id);

  $effect(() => {
    const current = arcs;
    if (!current.length) { geometries = {}; return; }
    let frame = 0;
    let last = '';
    const measure = () => {
      const next: Record<string, string> = {};
      for (const arc of current) {
        const source = document.querySelector(arc.sourceSelector);
        const target = document.querySelector(arc.targetSelector);
        if (!source || !target) continue;
        const a = visibleRect(source), b = visibleRect(target);
        next[arc.key] = getArcPath({ x: a.left + a.width / 2, y: a.top + a.height / 2 }, { x: b.left + b.width / 2, y: b.top + b.height / 2 });
      }
      const signature = JSON.stringify(next);
      if (signature !== last) { geometries = next; last = signature; }
      frame = requestAnimationFrame(measure);
    };
    frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  });
</script>
{#if arcs.length}
  <svg data-stack-target-arcs aria-hidden="true" class="pointer-events-none fixed inset-0" style="z-index:35" width="100%" height="100%">
    <defs>
      <filter id={`${uid}-glow`}><feGaussianBlur stdDeviation="3" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      <marker id={`${uid}-active`} markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto"><path d="M0,0 L8,3 L0,6 Z" fill="#C9B037" /></marker>
      <marker id={`${uid}-inactive`} markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto"><path d="M0,0 L8,3 L0,6 Z" fill="#9CA3AF" opacity="0.5" /></marker>
    </defs>
    {#each arcs as arc (arc.key)}
      {#if geometries[arc.key]}
        <path data-stack-target-arc={arc.key} d={geometries[arc.key]} stroke={arc.stackEntryId === active ? '#C9B037' : '#9CA3AF'} stroke-width={arc.stackEntryId === active ? 2.5 : 1.5} fill="none" opacity={arc.stackEntryId === active ? 1 : 0.25} filter={arc.stackEntryId === active && $preferences.vfxQuality !== 'minimal' ? `url(#${uid}-glow)` : undefined} marker-end={`url(#${uid}-${arc.stackEntryId === active ? 'active' : 'inactive'})`} />
      {/if}
    {/each}
  </svg>
{/if}
