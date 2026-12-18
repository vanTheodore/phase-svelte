<script lang="ts">
  import { game } from "../lib/store/game.svelte";
  import { prefs } from "../lib/store/prefs.svelte";
  import {
    arcPath,
    isOneOnOne,
    objectAnchorSelector,
    visibleRect,
    type Pos,
  } from "../lib/board/combatGeometry";
  import type { ObjectId, PlayerId } from "../lib/engine/types";

  /**
   * AttackTargetLines.tsx — red solid-arc arrows from attackers to their
   * declared targets. Player-target arrows only draw in multiplayer (>2
   * players); in 1v1 the player attack is implicit (React parity).
   *
   * The multiplayer off-screen HUD indicator arrows are deferred with the
   * multiplayer port — unreachable while the demo table is 1v1.
   */

  const gameState = $derived(game.snapshot?.state ?? null);
  const combat = $derived(gameState?.combat ?? null);
  const objects = $derived(gameState?.objects ?? null);
  const localPlayerId: PlayerId = 0;
  const isMinimal = $derived(prefs.current.vfxQuality === "minimal");
  const isMultiplayer = $derived(gameState != null && !isOneOnOne(gameState.players.length));

  interface Arrow {
    attackerId: ObjectId;
    target: { kind: "player"; playerId: PlayerId } | { kind: "object"; objectId: ObjectId };
    isAtMe: boolean;
  }

  interface ArrowData {
    key: string;
    from: Pos;
    to: Pos;
    isAtMe: boolean;
    isBlocked: boolean;
  }

  const blockedAttackerIds = $derived.by(() => {
    const ids = new Set<number>();
    if (!combat) return ids;
    for (const [attackerId, blockers] of Object.entries(combat.blocker_assignments)) {
      if (blockers.length > 0) ids.add(Number(attackerId));
    }
    return ids;
  });

  const arrows = $derived.by((): Arrow[] => {
    if (!combat) return [];
    const out: Arrow[] = [];
    for (const attacker of combat.attackers) {
      const t = attacker.attack_target;
      if ("Player" in t) {
        // Player-target arrows only draw in multiplayer; 1v1 is implicit.
        if (!isMultiplayer) continue;
        out.push({
          attackerId: attacker.object_id,
          target: { kind: "player", playerId: t.Player },
          isAtMe: t.Player === localPlayerId,
        });
      } else if ("Object" in t) {
        const controller = objects?.[String(t.Object)]?.controller;
        out.push({
          attackerId: attacker.object_id,
          target: { kind: "object", objectId: t.Object },
          isAtMe: controller === localPlayerId,
        });
      }
    }
    return out;
  });

  // RAF-polled positions — verbatim port of useAttackerArrowPositions
  // (stabilizes after 10 unchanged frames).
  let positions = $state<ArrowData[]>([]);
  $effect(() => {
    const list = arrows;
    if (list.length === 0) {
      positions = [];
      return;
    }
    let stableCount = 0;
    let prevRects = new Map<string, DOMRect>();
    let rafId = 0;

    const targetSelector = (t: Arrow["target"]) =>
      t.kind === "player" ? `[data-player-hud="${t.playerId}"]` : objectAnchorSelector(t.objectId);
    const targetKey = (t: Arrow["target"]) => (t.kind === "player" ? `p:${t.playerId}` : `o:${t.objectId}`);
    const arrowKey = (a: Arrow) => {
      const suffix = a.target.kind === "player" ? `p${a.target.playerId}` : `o${a.target.objectId}`;
      return `${a.attackerId}->${suffix}`;
    };

    const poll = () => {
      const current = new Map<string, DOMRect>();
      let changed = false;

      for (const a of list) {
        const fromKey = `o:${a.attackerId}`;
        const toKey = targetKey(a.target);
        if (!current.has(fromKey)) {
          const el = document.querySelector(objectAnchorSelector(a.attackerId));
          if (el) current.set(fromKey, visibleRect(el));
        }
        if (!current.has(toKey)) {
          const el = document.querySelector(targetSelector(a.target));
          if (el) current.set(toKey, visibleRect(el));
        }
        for (const key of [fromKey, toKey]) {
          const prev = prevRects.get(key);
          const now = current.get(key);
          if (!now) continue;
          if (
            !prev ||
            Math.abs(prev.left - now.left) > 0.5 ||
            Math.abs(prev.top - now.top) > 0.5 ||
            Math.abs(prev.width - now.width) > 0.5 ||
            Math.abs(prev.height - now.height) > 0.5
          ) {
            changed = true;
          }
        }
      }

      stableCount = changed ? 0 : stableCount + 1;
      prevRects = current;

      const next: ArrowData[] = [];
      for (const a of list) {
        const fromRect = current.get(`o:${a.attackerId}`);
        const toRect = current.get(targetKey(a.target));
        if (!fromRect || !toRect) continue;
        next.push({
          key: arrowKey(a),
          from: { x: fromRect.left + fromRect.width / 2, y: fromRect.top + fromRect.height / 2 },
          to: { x: toRect.left + toRect.width / 2, y: toRect.top + toRect.height / 2 },
          isAtMe: a.isAtMe,
          isBlocked: blockedAttackerIds.has(a.attackerId),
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
</script>

{#if positions.length > 0}
  <svg class="pointer-events-none fixed inset-0 z-30 h-full w-full" aria-hidden="true">
    <defs>
      {#if !isMinimal}
        <filter id="attack-target-glow">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      {/if}
      <marker id="attack-arrow-head" markerWidth="4" markerHeight="3.5" refX="4" refY="1.75" orient="auto">
        <path d="M0,0 L4,1.75 L0,3.5 Z" fill="rgba(220,38,38,0.95)" />
      </marker>
    </defs>

    {#each positions as arrow (arrow.key)}
      {@const d = arcPath(arrow.from, arrow.to)}
      {@const dash = arrow.isBlocked ? "8 6" : undefined}
      <g>
        <path
          {d}
          stroke="black"
          stroke-width={isMinimal ? 3 : 5}
          fill="none"
          stroke-linecap="round"
          stroke-dasharray={dash}
          marker-end="url(#attack-arrow-head)"
        />
        <path
          {d}
          stroke={arrow.isAtMe ? "rgba(220,38,38,0.95)" : "rgba(220,38,38,0.45)"}
          stroke-width={arrow.isAtMe ? 2.5 : 2}
          fill="none"
          filter={isMinimal || !arrow.isAtMe ? undefined : "url(#attack-target-glow)"}
          stroke-dasharray={dash}
          marker-end="url(#attack-arrow-head)"
          stroke-linecap="round"
        />
      </g>
    {/each}
  </svg>
{/if}
