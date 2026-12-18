<script lang="ts">
  import type { GameState, PlayerId } from "../lib/engine/types";
  import { cardFaceUrl } from "../lib/cards/cardImages";
  import * as m from "../lib/paraglide/messages.js";

  /**
   * StackDisplay.tsx / StackEntry.tsx — the rich stack panel: fixed dock
   * anchor (right by default, swap-dock button), collapsed peek tab at the
   * screen edge, header with title + cyan count pill, and a fanned pile of
   * card faces (getStackCardSize shrink, +10px stagger, stackFanStepPx
   * strips) with the seat-color bar, controller name pill and the
   * Next / Casting… corner badges. Layout math is ported verbatim from
   * stackLayout.ts / StackDisplay.tsx; the ability callouts, target arcs,
   * dragging and framer entrance motion are not migrated yet (buttons that
   * would open them carry a title note).
   */

  let { state: gameState }: { state: GameState } = $props();

  // useSeatColor's palette (hooks/useSeatColor.ts): seat order index.
  const SEAT_COLORS = ["#22D3EE", "#F43F5E", "#A78BFA", "#F59E0B", "#34D399", "#60A5FA"];

  let collapsed = $state(false);
  let dockedLeft = $state(false);
  let vw = $state(typeof window !== "undefined" ? window.innerWidth : 1600);
  let vh = $state(typeof window !== "undefined" ? window.innerHeight : 1000);

  $effect(() => {
    const onResize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });

  const entries = $derived(gameState.stack);

  const isPending = $derived(gameState.has_pending_cast);

  // ── Layout math (StackDisplay.tsx) ────────────────────────────────
  const widthScale = $derived(vw < 640 ? 0.58 : vw < 1024 ? 0.72 : vw < 1440 ? 0.86 : 1);
  const heightScale = $derived(vh < 820 ? 0.9 : 1);
  const responsiveScale = $derived(widthScale * heightScale);

  const rawCardSize = $derived.by(() => {
    const n = entries.length;
    const shrink = n <= 1 ? 1 : Math.max(140 / 240, 1.2 / Math.sqrt(n));
    const w = n <= 1 ? 240 : Math.round(240 * shrink);
    const h = Math.round(w / (63 / 88));
    return { width: Math.round(w * responsiveScale), height: Math.round(h * responsiveScale), gap: n <= 1 ? 10 : 6 };
  });

  const preferredCardSize = $derived({
    width: Math.max(112, rawCardSize.width),
    height: Math.max(156, rawCardSize.height),
  });
  const preferredStaggerX = $derived(vw < 768 ? 5 : 10);
  const panelPaddingX = $derived(vw < 768 ? 12 : 16);
  const panelPaddingY = $derived(vw < 768 ? 10 : 14);
  const rightOffsetPx = $derived(
    vw < 640 ? 12 : vw < 1024 ? 28 : vw < 1440 ? 56 : 112,
  );
  const topFraction = $derived(vw < 640 ? 0.38 : vw < 1024 ? 0.43 : 0.5);

  const gaps = $derived(Math.max(0, entries.length - 1));
  const preferredPanelWidth = $derived(
    Math.max(200, preferredCardSize.width + preferredStaggerX * gaps + panelPaddingX * 2 + 2),
  );
  const panelWidth = $derived(preferredPanelWidth);
  const cardSize = $derived.by(() => {
    const width = Math.min(
      preferredCardSize.width,
      Math.max(112, Math.floor(panelWidth - panelPaddingX * 2 - 2)),
    );
    return {
      width,
      height: Math.max(156, Math.round((preferredCardSize.height * width) / preferredCardSize.width)),
    };
  });
  const staggerX = $derived(
    gaps === 0
      ? 0
      : Math.min(
          preferredStaggerX,
          Math.max(0, (panelWidth - panelPaddingX * 2 - cardSize.width - 2) / gaps),
        ),
  );

  const fanStep = $derived(fanStepOf(cardSize.height));
  const entryTops = $derived(entries.map((_, i) => i * fanStep));
  const pileWidth = $derived(cardSize.width + staggerX * gaps);
  const pileHeight = $derived(cardSize.height + (entryTops.at(-1) ?? 0));
  const fullPanelHeight = $derived(pileHeight + panelPaddingY * 2 + 44);

  const PANEL_HEADER_HEIGHT = 44;
  const COLLAPSED_PEEK_PX = 44;
  const MIN_PANEL_HEIGHT = PANEL_HEADER_HEIGHT + 2;

  const panelTopPx = $derived(
    Math.min(
      Math.max(12, Math.round(vh * topFraction - fullPanelHeight / 2)),
      Math.max(12, vh - 12 - MIN_PANEL_HEIGHT),
    ),
  );
  const panelHeight = $derived(
    Math.min(fullPanelHeight, Math.max(MIN_PANEL_HEIGHT, vh - 12 - panelTopPx)),
  );
  const collapsedOffset = $derived(Math.max(0, panelWidth - COLLAPSED_PEEK_PX));

  function controllerName(controller: PlayerId): string {
    // The port's seat labels (PlayerHud renders the same strings).
    return controller === 0 ? "Player 1" : "Player 2";
  }

  const seatColor = (controller: PlayerId) => SEAT_COLORS[controller] ?? SEAT_COLORS[0];

  // Printed-art fallback: keep the name readable when Scryfall is unreachable
  // (the browser fetches card art at runtime).
  const failed = $state({} as Record<string, boolean>);
  const srcFor = (name: string) => (failed[name] ? null : cardFaceUrl(name));

  const nextEntry = $derived(entries.at(-1) ?? null);
  const nextName = $derived.by(() => {
    if (!nextEntry) return "";
    const obj = gameState.objects[String(nextEntry.source_id)];
    return obj?.name ?? "";
  });
</script>

{#if entries.length > 0 || isPending}
  <div
    class="stack-widget"
    class:docked-left={dockedLeft}
    class:collapsed
    style:top="{panelTopPx}px"
    style:--panel-w="{panelWidth}px"
    style:--panel-h="{panelHeight}px"
    style:--widget-x="{collapsed ? (dockedLeft ? -collapsedOffset : collapsedOffset) : 0}px"
    style:--safe-offset="{dockedLeft
      ? `calc(env(safe-area-inset-left, 0px) + ${collapsed ? 0 : rightOffsetPx}px)`
      : collapsed
        ? 'env(safe-area-inset-right, 0px)'
        : `calc(env(safe-area-inset-right, 0px) + ${rightOffsetPx}px + var(--game-right-rail-offset, 0px))`}"
  >
    {#if collapsed}
      <button
        type="button"
        class="collapsed-tab"
        onclick={() => (collapsed = false)}
        aria-label={m.st_expand({ count: entries.length, next: nextName })}
        title={m.st_expand({ count: entries.length, next: nextName })}
      >
        <span
          aria-hidden="true"
          class="rounded-full bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-cyan-200"
        >
          {entries.length}
        </span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          class="h-5 w-5 {dockedLeft ? 'rotate-180' : ''}"
          ><path
            fill-rule="evenodd"
            d="M12.78 4.22a.75.75 0 0 1 0 1.06L8.06 10l4.72 4.72a.75.75 0 1 1-1.06 1.06l-5.25-5.25a.75.75 0 0 1 0-1.06l5.25-5.25a.75.75 0 0 1 1.06 0Z"
            clip-rule="evenodd"
          /></svg
        >
      </button>
    {:else}
      <div class="panel">
        <div class="panel-head">
          <div class="flex shrink-0 items-center gap-2">
            <span class="text-[11px] font-semibold uppercase tracking-[0.24em] text-gray-400">
              {m.st_title()}
            </span>
            <span
              class="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200"
            >
              {entries.length}
            </span>
          </div>
          <div class="flex shrink-0 items-center">
            <button
              type="button"
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-white/8 hover:text-white"
              aria-label={dockedLeft ? m.st_dock_right() : m.st_dock_left()}
              title={dockedLeft ? m.st_dock_right() : m.st_dock_left()}
              onclick={() => (dockedLeft = !dockedLeft)}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke-width="2"
                stroke="currentColor"
                class="h-4 w-4"
                ><path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-9L21 3m0 0-4.5 4.5M21 3H7.5"
                /></svg
              >
            </button>
            <button
              type="button"
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-white/8 hover:text-white"
              aria-label={m.st_collapse()}
              title={m.st_collapse()}
              onclick={() => (collapsed = true)}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                class="h-4 w-4 {dockedLeft ? 'rotate-180' : ''}"
                ><path
                  fill-rule="evenodd"
                  d="M7.22 4.22a.75.75 0 0 1 1.06 0l5.25 5.25a.75.75 0 0 1 0 1.06l-5.25 5.25a.75.75 0 1 1-1.06-1.06L11.94 10 7.22 5.28a.75.75 0 0 1 0-1.06Z"
                  clip-rule="evenodd"
                /></svg
              >
            </button>
          </div>
        </div>

        <div class="pile-scroller">
          <div
            class="pile"
            style:width="{pileWidth}px"
            style:height="{pileHeight + panelPaddingY - 2}px"
            style:margin-left="{panelPaddingX}px"
            style:margin-top="{panelPaddingY}px"
          >
            {#each entries as entry, i (entry.id)}
              {@const obj = gameState.objects[String(entry.source_id)]}
              {@const isTop = i === entries.length - 1}
              {@const name = obj?.name ?? `#${entry.source_id}`}
              <div
                class="entry"
                style:top="{entryTops[i]}px"
                style:left="{i * staggerX}px"
                style:z-index={i + 1}
              >
                <!-- Seat-color left-edge bar — identifies controller at a glance. -->
                <div
                  class="pointer-events-none absolute inset-y-0 left-0 z-[1] w-[3px] rounded-l-lg"
                  style:background-color={seatColor(entry.controller)}
                ></div>
                <div
                  class="relative overflow-hidden rounded-lg shadow-lg ring-1 ring-white/10"
                  style:width="{cardSize.width}px"
                  style:height="{cardSize.height}px"
                >
                  {#if srcFor(name)}
                    <img
                      src={srcFor(name)}
                      alt={name}
                      class="h-full w-full object-cover"
                      draggable="false"
                      onerror={() => (failed[name] = true)}
                    />
                  {:else}
                    <div
                      class="flex h-full w-full items-center justify-center rounded-lg border border-gray-600 bg-gray-800 px-2 text-center font-semibold text-gray-200"
                      style:font-size="{nameFont(cardSize.height) + 2}px"
                    >
                      {name}
                    </div>
                  {/if}
                </div>
                <!-- Controller name pill (seat color, person glyph). -->
                <button
                  type="button"
                  class="absolute z-20 flex max-w-[65%] items-start bg-transparent p-0 text-left outline-none"
                  style:left="7px"
                  style:top="{Math.max(
                    hitTop(cardSize.height),
                    nameTagTop(cardSize.height),
                  )}px"
                  style:height="{nameHitHeight(cardSize.height)}px"
                  style:min-width="{nameHitHeight(cardSize.height)}px"
                  style:padding-top="{Math.max(
                    0,
                    nameTagTop(cardSize.height) - hitTop(cardSize.height),
                  )}px"
                  aria-label={controllerName(entry.controller)}
                  title={controllerName(entry.controller)}
                >
                  <span
                    class="block max-w-full truncate rounded-full text-center font-bold text-black shadow"
                    style:height="{namePillHeight(cardSize.height)}px"
                    style:min-width="{namePillHeight(cardSize.height)}px"
                    style:padding-inline="{Math.round(
                      (namePillHeight(cardSize.height) * 7) / 18,
                    )}px"
                    style:font-size="{nameFont(cardSize.height)}px"
                    style:line-height="{namePillHeight(cardSize.height)}px"
                    style:background-color={seatColor(entry.controller)}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      class="mr-0.5 inline-block"
                      style:width="{nameFont(cardSize.height)}px"
                      style:height="{nameFont(cardSize.height)}px"
                      style:vertical-align="-0.12em"
                      ><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle
                        cx="12"
                        cy="7"
                        r="4"
                      /></svg
                    >
                    {controllerName(entry.controller)}
                  </span>
                </button>
                <!-- Corner badge: Casting… for a pending spell, Next for the top entry. -->
                {#if isPending && isTop}
                  <span
                    class="absolute -right-1 animate-pulse rounded-full bg-cyan-500 px-2 py-0.5 text-[10px] font-bold text-black shadow-md"
                    style:top="{badgeTop(cardSize.width, cardSize.height)}px"
                    style:font-size="{chipFont(cardSize.height)}px"
                    style:line-height="{badgeLineHeight(cardSize.width, cardSize.height)}px"
                  >
                    {m.st_casting()}
                  </span>
                {:else if isTop}
                  <span
                    class="absolute -right-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-black shadow-md"
                    style:top="{badgeTop(cardSize.width, cardSize.height)}px"
                    style:font-size="{chipFont(cardSize.height)}px"
                    style:line-height="{badgeLineHeight(cardSize.width, cardSize.height)}px"
                  >
                    {m.st_next()}
                  </span>
                {/if}
              </div>
            {/each}
          </div>
        </div>
      </div>
    {/if}
  </div>
{/if}

<script lang="ts" module>
  // Pure geometry helpers ported from stackLayout.ts (no bolt tabs in the
  // port, so stackNameTagLeftPx is the constant 7px).
  function nameFont(cardHeight: number): number {
    return Math.min(17, Math.max(11, Math.round(cardHeight * 0.036)));
  }
  function namePillHeight(cardHeight: number): number {
    return Math.max(18, Math.round(nameFont(cardHeight) * 1.6));
  }
  function nameTagTop(cardHeight: number): number {
    return Math.max(9 + Math.ceil(nameFont(cardHeight) * 1.25) + 1, Math.ceil(cardHeight * 0.125) + 1);
  }
  function nameHitHeight(cardHeight: number): number {
    return Math.max(44, namePillHeight(cardHeight));
  }
  /** stackFanStepPx: the strip each next card leaves exposed. */
  function fanStepOf(cardHeight: number): number {
    return Math.ceil(
      Math.max(
        nameTagTop(cardHeight) + namePillHeight(cardHeight) + 4,
        nameHitHeight(cardHeight) + 4,
      ),
    );
  }
  /** stackNameTagHitTopPx. */
  function hitTop(cardHeight: number): number {
    return fanStepOf(cardHeight) - 4 - nameHitHeight(cardHeight);
  }
  function chipFont(cardHeight: number): number {
    return Math.max(10, nameFont(cardHeight) - 1);
  }
  function printedCostTop(cardWidth: number, cardHeight: number): number {
    return cardHeight * 0.05 - cardWidth * 0.005;
  }
  function badgeLineHeight(cardWidth: number, cardHeight: number): number {
    const font = chipFont(cardHeight);
    const room = Math.floor(printedCostTop(cardWidth, cardHeight) - 1) + 8 - 4;
    return Math.max(font, Math.min(Math.round(font * 1.5), room));
  }
  /** stackCornerBadgeTopPx: 8px above the card, higher only near the cost. */
  function badgeTop(cardWidth: number, cardHeight: number): number {
    return Math.min(
      -8,
      Math.floor(printedCostTop(cardWidth, cardHeight) - 1) - (badgeLineHeight(cardWidth, cardHeight) + 4),
    );
  }
</script>

<style>
  /* DraggableWidget anchor (StackDisplay): fixed, docked to the right edge
     with the action-rail offset, or the left edge when swapped. */
  .stack-widget {
    position: fixed;
    z-index: 35;
    width: var(--panel-w);
    max-width: calc(100% - 24px);
    pointer-events: none;
    transform: translateX(var(--widget-x));
    transition: transform 0.24s cubic-bezier(0.2, 0.9, 0.3, 1);
  }

  .stack-widget:not(.docked-left) {
    right: var(--safe-offset);
  }

  .stack-widget.docked-left {
    left: var(--safe-offset);
  }

  .panel {
    pointer-events: auto;
    position: relative;
    display: flex;
    flex-direction: column;
    width: var(--panel-w);
    height: var(--panel-h);
    overflow: hidden;
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    background: rgba(3, 7, 18, 0.55);
    box-shadow: 0 16px 36px rgba(0, 0, 0, 0.25);
    backdrop-filter: blur(4px);
  }

  .panel-head {
    position: relative;
    z-index: 20;
    display: flex;
    height: 44px;
    flex-shrink: 0;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    padding: 0 12px;
  }

  .pile-scroller {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
  }

  .pile {
    position: relative;
  }

  .entry {
    position: absolute;
  }

  /* React collapsed tab: 44px peek at the screen edge (the panel slides
     away behind it). */
  .collapsed-tab {
    pointer-events: auto;
    position: absolute;
    top: 50%;
    z-index: 20;
    display: flex;
    height: 64px;
    width: 44px;
    transform: translateY(-50%);
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    background: #030712;
    color: #d1d5db;
    box-shadow: 0 8px 18px rgba(0, 0, 0, 0.36);
    transition:
      background-color 0.15s ease,
      color 0.15s ease;
  }

  .collapsed-tab:hover {
    background: #111827;
    color: #fff;
  }

  .stack-widget:not(.docked-left) .collapsed-tab {
    left: 0;
    border-top-left-radius: 8px;
    border-bottom-left-radius: 8px;
  }

  .stack-widget.docked-left .collapsed-tab {
    right: 0;
    border-top-right-radius: 8px;
    border-bottom-right-radius: 8px;
  }
</style>
