<script lang="ts">
  /** Atmospheric motes for the menu scene — a CSS stand-in for the React
   *  client's framer-motion SceneParticles: slow-drifting glow specks over
   *  the shared backdrop. */

  interface Mote {
    left: number;
    top: number;
    size: number;
    dur: number;
    delay: number;
    hue: string;
  }

  const MOTES: Mote[] = Array.from({ length: 26 }, (_, i) => {
    // Deterministic scatter so SSR/hydration-style re-renders stay stable.
    const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
    const palette = ["rgba(251,146,60,", "rgba(56,189,248,", "rgba(52,211,153,"];
    return {
      left: r(1) * 100,
      top: r(2) * 100,
      size: 2 + r(3) * 3,
      dur: 9 + r(4) * 12,
      delay: -r(5) * 14,
      hue: palette[Math.floor(r(6) * 3)],
    };
  });
</script>

<div class="scene-particles" aria-hidden="true">
  {#each MOTES as m, i (i)}
    <span
      class="mote"
      style:left="{m.left}%"
      style:top="{m.top}%"
      style:width="{m.size}px"
      style:height="{m.size}px"
      style:background="{m.hue} 0.55)"
      style:animation-duration="{m.dur}s"
      style:animation-delay="{m.delay}s"
    ></span>
  {/each}
</div>

<style>
  .scene-particles {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
    z-index: 0;
  }

  .mote {
    position: absolute;
    border-radius: 50%;
    filter: blur(0.4px);
    opacity: 0;
    animation-name: drift;
    animation-timing-function: ease-in-out;
    animation-iteration-count: infinite;
  }

  @keyframes drift {
    0% {
      opacity: 0;
      transform: translateY(0) scale(0.8);
    }
    25% {
      opacity: 0.5;
    }
    75% {
      opacity: 0.35;
    }
    100% {
      opacity: 0;
      transform: translateY(-46px) scale(1.1);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .mote {
      animation: none;
      opacity: 0.25;
    }
  }
</style>
