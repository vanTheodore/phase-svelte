<script lang="ts">
  import type { Phase } from "../lib/engine/types";

  /**
   * CombatLine.tsx — midfield combat line (alchemy's BattleLine). A faint
   * slate midline is always visible; during combat phases it warms to a
   * pulsing red/orange, with an ignition flash + glow when combat begins
   * and three staggered ember particles drifting along the line.
   *
   * framer-motion → CSS keyframes (pulse 1.2s, ignition 0.5s/0.7s, embers
   * 2.5s/3s/2s with delays 0/0.5/1). `prefers-reduced-motion` disables the
   * animation like React's useReducedMotion.
   */

  /** CR 506.1: combat phase steps. */
  const COMBAT_PHASES: ReadonlySet<Phase> = new Set<Phase>([
    "BeginCombat",
    "DeclareAttackers",
    "DeclareBlockers",
    "CombatDamage",
    "EndCombat",
  ]);

  let { phase }: { phase: Phase | undefined } = $props();

  const inCombat = $derived(phase !== undefined && COMBAT_PHASES.has(phase));

  // useReducedMotion — system prefers-reduced-motion query (React parity).
  let reducedMotion = $state(false);
  $effect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => (reducedMotion = mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  });

  // Ignition flash re-fires each time combat begins (derived-state
  // transition detection, alchemy pattern): visible for 700ms per entry.
  let showIgnition = $state(false);
  let prevCombat = false;
  $effect(() => {
    if (inCombat && !prevCombat) {
      prevCombat = true;
      if (!reducedMotion) {
        showIgnition = true;
        const t = setTimeout(() => (showIgnition = false), 700);
        return () => clearTimeout(t);
      }
    } else if (!inCombat && prevCombat) {
      prevCombat = false;
      showIgnition = false;
    }
  });
</script>

{#snippet ember(
  size: number,
  color: string,
  glow: string,
  from: string,
  to: string,
  dur: number,
  delay: number,
)}
  <span
    class="ember"
    class:run={inCombat && !reducedMotion}
    style:width="{size}px"
    style:height="{size}px"
    style:margin-top="{-size / 2}px"
    style:background={color}
    style:box-shadow="0 0 {size * 2}px {glow}"
    style:--from={from}
    style:--to={to}
    style:--dur="{dur}s"
    style:--delay="{delay}s"
  ></span>
{/snippet}

<div
  class="combat-line"
  class:in-combat={inCombat && !reducedMotion}
  class:reduce={reducedMotion}
  aria-hidden="true"
>
  <!-- Main line -->
  <div class="main"></div>

  <!-- Ignition flash + glow — bright sweep when combat begins (700ms) -->
  {#if showIgnition && !reducedMotion}
    <span class="ignition-flash"></span>
    <span class="ignition-glow"></span>
  {/if}

  <!-- Ember particles — three staggered drifts along the line during combat -->
  {#if inCombat && !reducedMotion}
    <!-- Ember particles — three staggered drifts along the line during combat -->
    {@render ember(4, "rgba(251,146,60,0.9)", "rgba(251,146,60,0.7)", "10%", "90%", 2.5, 0)}
    {@render ember(3, "rgba(239,68,68,0.8)", "rgba(239,68,68,0.6)", "85%", "15%", 3, 0.5)}
    {@render ember(3, "rgba(255,200,60,0.85)", "rgba(255,200,60,0.6)", "20%", "80%", 2, 1)}
  {/if}
</div>

<style>
  .combat-line {
    position: relative;
    z-index: 0;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 4px 32px;
    pointer-events: none;
  }

  .main {
    width: 100%;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(148, 163, 184, 0.2), transparent);
    box-shadow: 0 0 3px 1px rgba(148, 163, 184, 0.06);
  }

  .combat-line.in-combat .main {
    height: 1.5px;
    animation: line-pulse 1.2s ease-in-out infinite;
  }

  @keyframes line-pulse {
    0%,
    100% {
      box-shadow:
        0 0 6px 1px rgba(239, 68, 68, 0.2),
        0 0 14px 3px rgba(239, 68, 68, 0.1);
      background: linear-gradient(
        90deg,
        transparent 5%,
        rgba(239, 68, 68, 0.25) 30%,
        rgba(251, 146, 60, 0.3) 50%,
        rgba(239, 68, 68, 0.25) 70%,
        transparent 95%
      );
    }
    50% {
      box-shadow:
        0 0 12px 3px rgba(239, 68, 68, 0.4),
        0 0 24px 6px rgba(239, 68, 68, 0.15);
      background: linear-gradient(
        90deg,
        transparent 5%,
        rgba(239, 68, 68, 0.45) 30%,
        rgba(251, 146, 60, 0.5) 50%,
        rgba(239, 68, 68, 0.45) 70%,
        transparent 95%
      );
    }
  }

  .ignition-flash {
    position: absolute;
    left: 0;
    right: 0;
    margin-inline: 32px;
    height: 2px;
    top: 50%;
    margin-top: -1px;
    background: linear-gradient(
      90deg,
      transparent,
      rgba(255, 200, 60, 0.9) 20%,
      rgba(255, 255, 255, 0.95) 50%,
      rgba(255, 200, 60, 0.9) 80%,
      transparent
    );
    filter: blur(1px);
    animation: ignition-sweep 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  @keyframes ignition-sweep {
    0% {
      transform: scaleX(0);
      opacity: 0;
    }
    60% {
      transform: scaleX(1.1);
      opacity: 1;
    }
    100% {
      transform: scaleX(1);
      opacity: 0;
    }
  }

  .ignition-glow {
    position: absolute;
    left: 0;
    right: 0;
    margin-inline: 32px;
    height: 40px;
    top: 50%;
    margin-top: -20px;
    background: linear-gradient(
      90deg,
      transparent,
      rgba(239, 68, 68, 0.3) 30%,
      rgba(251, 146, 60, 0.4) 50%,
      rgba(239, 68, 68, 0.3) 70%,
      transparent
    );
    filter: blur(8px);
    animation: ignition-bloom 0.7s ease-out forwards;
  }

  @keyframes ignition-bloom {
    0% {
      opacity: 0;
      transform: scaleY(0.5);
    }
    45% {
      opacity: 1;
      transform: scaleY(3);
    }
    100% {
      opacity: 0.6;
      transform: scaleY(1.5);
    }
  }

  .ember {
    position: absolute;
    border-radius: 9999px;
    top: 50%;
    opacity: 0;
  }

  .ember.run {
    animation: ember-drift var(--dur) linear var(--delay) infinite;
  }

  @keyframes ember-drift {
    0% {
      left: var(--from);
      opacity: 0;
    }
    15% {
      opacity: 1;
    }
    85% {
      opacity: 1;
    }
    100% {
      left: var(--to);
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .main,
    .ember {
      animation: none !important;
    }
    .ignition-flash,
    .ignition-glow {
      display: none;
    }
  }
</style>
