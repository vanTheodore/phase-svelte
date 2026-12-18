<script lang="ts">
  import type { Snippet } from "svelte";

  /**
   * MenuActionTile (port of `components/menu/MenuActionTile.tsx`): the shared
   * primary action control for the home dashboard and draft landing. One quiet
   * material surface holds icon, title, explanation and CTA. The framer-motion
   * hover variants (lift + TileMotif particle field) are CSS here: the tile's
   * own `group` hover drives both, matching `whileHover="hover"` propagation.
   */

  type Tone = "arcane" | "jade" | "ember";
  type Motif = "swords" | "network" | "pack";

  interface Props {
    title: string;
    description: string;
    tone: Tone;
    /** Label for the call-to-action footer (e.g. "Enter"). */
    enterLabel: string;
    onclick: () => void;
    disabled?: boolean;
    /** Renders the section icon at the requested size. */
    renderIcon: Snippet<[string]>;
    motif?: Motif;
  }

  let { title, description, tone, enterLabel, onclick, disabled = false, renderIcon, motif }: Props = $props();

  const TONE: Record<Tone, { text: string; border: string; token: string; wash: string; rgb: string }> = {
    arcane: {
      text: "text-arcane-text",
      border: "border-white/10",
      token: "border-arcane/60 text-arcane-soft",
      wash: "bg-[radial-gradient(100%_120%_at_100%_0%,rgba(56,189,248,0.14),transparent_62%)]",
      rgb: "56 189 248",
    },
    jade: {
      text: "text-jade-text",
      border: "border-white/10",
      token: "border-jade/60 text-jade-soft",
      wash: "bg-[radial-gradient(100%_120%_at_100%_0%,rgba(52,211,153,0.14),transparent_62%)]",
      rgb: "52 211 153",
    },
    ember: {
      text: "text-ember-text",
      border: "border-white/10",
      token: "border-ember/60 text-ember-soft",
      wash: "bg-[radial-gradient(100%_120%_at_100%_0%,rgba(245,158,11,0.16),transparent_62%)]",
      rgb: "245 158 11",
    },
  };

  const t = $derived(TONE[tone]);
  const showMotif = $derived(Boolean(motif) && !disabled);

  // TileMotif.tsx: MOTIFS + PARTICLE_CONFIG + ringOffset (deterministic,
  // index-derived — no per-render jitter).
  const MOTIFS: Record<Motif, { particle: "spark" | "pulse" | "float"; count: number }> = {
    swords: { particle: "spark", count: 16 },
    network: { particle: "pulse", count: 11 },
    pack: { particle: "float", count: 13 },
  };
  const PARTICLE_CONFIG = {
    spark: { duration: 0.9, radius: 50, rise: 0 },
    pulse: { duration: 1.6, radius: 38, rise: 0 },
    float: { duration: 2.3, radius: 34, rise: -22 },
  } as const;

  interface ParticleSpec {
    dx: number;
    dy: number;
    delay: number;
    dur: number;
    rise: number;
    style: "spark" | "pulse" | "float";
  }

  const particles = $derived.by((): ParticleSpec[] => {
    if (!motif) return [];
    const spec = MOTIFS[motif];
    const cfg = PARTICLE_CONFIG[spec.particle];
    return Array.from({ length: spec.count }, (_, i) => {
      const angle = (i / spec.count) * Math.PI * 2 + (i % 2) * 0.5;
      const r = cfg.radius * (0.7 + ((i * 3) % 5) / 10);
      return {
        dx: Math.cos(angle) * r,
        dy: Math.sin(angle) * r,
        delay: (i / spec.count) * cfg.duration,
        dur: cfg.duration,
        rise: cfg.rise,
        style: spec.particle,
      };
    });
  });
</script>

<button
  type="button"
  {disabled}
  {onclick}
  class="group relative isolate flex min-h-[178px] overflow-hidden rounded-[12px] border text-left shadow-[0_12px_30px_rgba(0,0,0,0.22)] transition-all duration-200 surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060a16] {disabled
    ? 'cursor-not-allowed opacity-50'
    : `cursor-pointer ${t.border} hover:-translate-y-0.5 hover:border-hairline-hover hover:shadow-[0_18px_38px_rgba(0,0,0,0.32)]`}"
>
  <span aria-hidden="true" class="pointer-events-none absolute inset-0 {t.wash}"></span>
  <div
    aria-hidden="true"
    class="pointer-events-none absolute -right-4 -top-5 h-32 w-32 opacity-[0.10] transition-all duration-300 group-hover:-right-1 group-hover:opacity-[0.16]"
  >
    {@render renderIcon("h-32 w-32")}
    {#if showMotif && motif}
      <!-- TileMotifLayer: tone-colored ring of motes around the unchanged icon.
           Rest = invisible; `.group:hover` runs each particle's loop with its
           per-index delay (framer variants rest→hover, infinite on hover). -->
      <div
        class="tile-motif pointer-events-none absolute inset-0 flex items-center justify-center"
        style="--motif-rgb: {t.rgb};"
      >
        {#each particles as p (p)}
          <span
            class="motif-particle motif-{p.style}"
            style="--dx: {p.dx}px; --dy: {p.dy}px; --rise: {p.rise}px; --dur: {p.dur}s; --delay: {p.delay}s;"
          ></span>
        {/each}
      </div>
    {/if}
  </div>
  <div class="relative z-10 flex w-full flex-col items-start px-5 py-5">
    <span class="flex h-10 w-10 items-center justify-center rounded-[9px] border bg-black/28 shadow-[inset_0_1px_rgba(255,255,255,0.07)] {t.token}">
      {@render renderIcon("h-5 w-5")}
    </span>
    <div class="mt-auto max-w-[15.5rem] pt-5">
      <h2 class="font-display text-[1.35rem] font-semibold leading-none tracking-[-0.025em] text-fg">
        {title}
      </h2>
      <p class="mt-2 text-[0.84rem] leading-snug text-fg-card-body">{description}</p>
      <span class="mt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.11em] {t.text}">
        {enterLabel}
        <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-current transition-transform duration-150 group-hover:translate-x-0.5"
          ><path d="m13.2 5.4 1.4-1.4 8 8-8 8-1.4-1.4 5.6-5.6H2v-2h16.8l-5.6-5.6Z" /></svg
        >
      </span>
    </div>
  </div>
</button>

<style>
  .motif-particle {
    position: absolute;
    left: 50%;
    top: 50%;
    height: 6px;
    width: 6px;
    border-radius: 9999px;
    background: rgb(var(--motif-rgb));
    box-shadow: 0 0 6px rgb(var(--motif-rgb));
    opacity: 0;
    transform: translate(-50%, -50%) scale(0);
  }

  /* Animation only while the tile is hovered (framer whileHover label). */
  .group:hover .motif-spark {
    animation: motif-spark var(--dur) var(--delay) infinite ease-out;
  }
  .group:hover .motif-pulse {
    animation: motif-pulse var(--dur) var(--delay) infinite ease-in-out;
  }
  .group:hover .motif-float {
    animation: motif-float var(--dur) var(--delay) infinite ease-out;
  }

  /* spark: fling sharp motes outward fast (travel 0 → dx, fade out). */
  @keyframes motif-spark {
    0% {
      opacity: 0;
      transform: translate(-50%, -50%) scale(0);
    }
    30% {
      opacity: 1;
      transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1);
    }
    100% {
      opacity: 0;
      transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.2);
    }
  }

  /* pulse: hold the orbit position (a node blinking in place). */
  @keyframes motif-pulse {
    0% {
      opacity: 0;
      transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0);
    }
    50% {
      opacity: 1;
      transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1);
    }
    100% {
      opacity: 0;
      transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.35);
    }
  }

  /* float: drift soft embers gently upward (rise = --rise, easeOut). */
  @keyframes motif-float {
    0% {
      opacity: 0;
      transform: translate(-50%, -50%) scale(0);
    }
    30% {
      opacity: 1;
      transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1);
    }
    100% {
      opacity: 0;
      transform: translate(
        calc(-50% + var(--dx)),
        calc(-50% + var(--dy) + var(--rise))
      )
        scale(0.35);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .group:hover .motif-particle {
      animation: none;
    }
  }
</style>
