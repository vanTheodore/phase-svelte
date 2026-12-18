/**
 * Port of `client/src/components/board/BattlefieldBackground.tsx` +
 * `ArenaBackground.tsx` (static painting layer; the WebGL ambiance canvas is
 * the one deliberate omission — it is decorative motion, covered by the
 * "CSS substitutes for framer/WebGL flourishes" scope).
 *
 * Preference source: the same localStorage record React's zustand persist
 * writes (`phase-preferences`), key `boardBackground` (default "auto-wubrg").
 */
<script lang="ts">
  import { onMount } from "svelte";
  import type { ManaColor } from "../../lib/engine/types";
  import type { GameState, PlayerId } from "../../lib/engine/types";
  import { ARENA_ART } from "../../lib/board/arenaBackgrounds";
  import { BATTLEFIELDS, BATTLEFIELD_MAP } from "../../lib/board/battlefields";
  import { PLAIN_BACKGROUND_MAP } from "../../lib/board/plainBackgrounds";
  import { getDeckDominantColor } from "../../lib/viewmodel/dominantColor";

  interface Props {
    gameState: GameState | null;
    playerId: PlayerId;
  }
  let { gameState, playerId }: Props = $props();

  type Resolved =
    | { kind: "arena"; color: ManaColor }
    | { kind: "image"; src: string }
    | { kind: "color"; css: string }
    | null;

  let boardBackground = $state("auto-wubrg");
  let customBackgroundUrl = $state("");

  onMount(() => {
    try {
      const raw = localStorage.getItem("phase-preferences");
      if (raw) {
        const parsed = JSON.parse(raw);
        const s = parsed?.state ?? parsed;
        if (typeof s?.boardBackground === "string") boardBackground = s.boardBackground;
        if (typeof s?.customBackgroundUrl === "string") customBackgroundUrl = s.customBackgroundUrl;
      }
    } catch {
      /* defaults stand */
    }
  });

  function pickRandomColor(): ManaColor {
    return BATTLEFIELDS[Math.floor(Math.random() * BATTLEFIELDS.length)].color;
  }

  /** Session lock, same semantics as React's lockedRef (reset on remount). */
  let locked: ManaColor | null = null;

  function resolveBackground(deckColor: ManaColor | null | undefined): Resolved {
    if (boardBackground === "none") return null;

    if (boardBackground === "custom") {
      return customBackgroundUrl ? { kind: "image", src: customBackgroundUrl } : null;
    }

    if (boardBackground === "random") {
      if (!locked) locked = pickRandomColor();
      return { kind: "arena", color: locked };
    }

    if (boardBackground === "auto-wubrg") {
      // The lock is authoritative once set (see BattlefieldBackground.tsx).
      if (locked) return { kind: "arena", color: locked };
      // No seat/game state yet — hold off so the lock is never seeded from a
      // partial deck.
      if (deckColor === undefined) return null;
      locked = deckColor ?? pickRandomColor();
      return { kind: "arena", color: locked };
    }

    const plain = PLAIN_BACKGROUND_MAP[boardBackground];
    if (plain) return { kind: "color", css: plain.css };

    const battlefield = BATTLEFIELD_MAP[boardBackground];
    if (battlefield) return { kind: "arena", color: battlefield.color };

    return null;
  }

  const deckColor = $derived.by((): ManaColor | null | undefined => {
    if (boardBackground !== "auto-wubrg" || locked) return undefined;
    if (!gameState) return undefined;
    const player = gameState.players[playerId];
    if (!player) return undefined;
    return getDeckDominantColor(
      player.library,
      player.hand,
      gameState.battlefield,
      gameState.objects,
      playerId,
    );
  });

  const bg = $derived(resolveBackground(deckColor));
</script>

{#if bg}
  <div
    aria-hidden="true"
    class="pointer-events-none fixed inset-0"
    class:bg-cover={bg.kind === "image"}
    class:bg-center={bg.kind === "image"}
    style={bg.kind === "image"
      ? `background-image: url("${bg.src.replace(/["\\]/g, (c) => `\\${c}`)}")`
      : bg.kind === "color"
        ? `background-color: ${bg.css}`
        : ""}
  >
    {#if bg.kind === "arena"}
      <div aria-hidden="true" class="pointer-events-none absolute inset-0 overflow-hidden">
        <img src={ARENA_ART[bg.color]} alt="" class="absolute inset-0 h-full w-full object-cover" />
      </div>
    {/if}
  </div>
{/if}
