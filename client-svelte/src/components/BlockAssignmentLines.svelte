<script lang="ts">
  import { game } from "../lib/store/game.svelte";
  import { prefs } from "../lib/store/prefs.svelte";
  import {
    arcPath,
    objectAnchorSelector,
    visibleRect,
    type Pos,
  } from "../lib/board/combatGeometry";
  import type { ObjectId } from "../lib/engine/types";

  /**
   * BlockAssignmentLines.tsx — cyan arcs from blockers to the attackers they
   * block. Pairs come from the committed engine state
   * (`combat.blocker_assignments`; React merges the interactive uiStore
   * assignment map too — the Svelte port has no interactive blocker UI yet).
   *
   * The multiplayer off-screen HUD indicator arrows are deferred with the
   * multiplayer port — unreachable while the demo table is 1v1.
   */

  const BLOCK_COLOR = "rgba(56,189,248,0.95)";
  const BLOCK_COLOR_HEAD = "rgba(56,189,248,0.9)";

  const gameState = $derived(game.snapshot?.state ?? null);
  const combat = $derived(gameState?.combat ?? null);
  const isMinimal = $derived(prefs.current.vfxQuality === "minimal");

  type Pair = [ObjectId, ObjectId];

  const pairs = $derived.by((): Pair[] => {
    if (!combat) return [];
    const out: Pair[] = [];
    for (const [attackerId, blockers] of Object.entries(combat.blocker_assignments)) {
      for (const blockerId of blockers) {
        out.push([blockerId, Number(attackerId)]);
      }
    }
    return out;
  });

  const isVisible = $derived(pairs.length > 0);

  interface LinePos {
    from: Pos;
    to: Pos;
  }

  // RAF polling for element positions — verbatim port of useRafPositions
  // (stabilizes after 10 unchanged frames).
  let positions = $state<Map<string, LinePos>>(new Map());
  $effect(() => {
    const list = pairs;
    if (list.length === 0) {
      positions = new Map();
      return;
    }
    let stableCount = 0;
    let prevRects = new Map<string, DOMRect>();
    let rafId = 0;

    const poll = () => {
      const currentRects = new Map<string, DOMRect>();
      let changed = false;

      for (const [fromId, toId] of list) {
        for (const id of [fromId, toId]) {
          const key = String(id);
          if (currentRects.has(key)) continue;
          const el = document.querySelector(objectAnchorSelector(id));
          if (!el) continue;
          const rect = visibleRect(el);
          currentRects.set(key, rect);
          const prev = prevRects.get(key);
          if (
            !prev ||
            Math.abs(prev.left - rect.left) > 0.5 ||
            Math.abs(prev.top - rect.top) > 0.5 ||
            Math.abs(prev.width - rect.width) > 0.5 ||
            Math.abs(prev.height - rect.height) > 0.5
          ) {
            changed = true;
          }
        }
      }

      stableCount = changed ? 0 : stableCount + 1;
      prevRects = currentRects;

      const next = new Map<string, LinePos>();
      for (const [fromId, toId] of list) {
        const fromRect = currentRects.get(String(fromId));
        const toRect = currentRects.get(String(toId));
        if (!fromRect || !toRect) continue;
        next.set(`${fromId}:${toId}`, {
          from: { x: fromRect.left + fromRect.width / 2, y: fromRect.top + fromRect.height / 2 },
          to: { x: toRect.left + toRect.width / 2, y: toRect.top + toRect.height / 2 },
        });
      }
      positions = next;

      if (stableCount < 10) {
        rafId = requestAnimationFrame(poll);
      } else {
        rafId = 0;
      }
    };

    const restart = () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
      stableCount = 0;
      prevRects = new Map();
      rafId = requestAnimationFrame(poll);
    };
    restart();
    window.addEventListener("resize", restart);
    window.visualViewport?.addEventListener("resize", restart);
    window.addEventListener("scroll", restart, true);
    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", restart);
      window.visualViewport?.removeEventListener("resize", restart);
      window.removeEventListener("scroll", restart, true);
    };
  });

  const showCreatureArrows = $derived(isVisible && positions.size > 0);
</script>

{#if showCreatureArrows}
  <svg class="pointer-events-none fixed inset-0 z-30 h-full w-full" aria-hidden="true">
    <defs>
      {#if !isMinimal}
        <filter id="block-line-glow">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      {/if}
      <marker id="block-arrow-head" markerWidth="4" markerHeight="3.5" refX="4" refY="1.75" orient="auto">
        <path d="M0,0 L4,1.75 L0,3.5 Z" fill={BLOCK_COLOR_HEAD} />
      </marker>
    </defs>

    {#each [...positions.entries()] as [pairKey, pos] (pairKey)}
      {@const d = arcPath(pos.from, pos.to)}
      <g>
        <path
          {d}
          stroke="black"
          stroke-width={isMinimal ? 3 : 5}
          fill="none"
          stroke-linecap="round"
          marker-end="url(#block-arrow-head)"
        />
        <path
          {d}
          stroke={BLOCK_COLOR}
          stroke-width={isMinimal ? 1.5 : 2}
          fill="none"
          filter={isMinimal ? undefined : "url(#block-line-glow)"}
          marker-end="url(#block-arrow-head)"
          stroke-linecap="round"
        />
      </g>
    {/each}
  </svg>
{/if}
