import { fanGeometry, spreadFactor } from "../card/fanGeometry";

/**
 * Pure port of `client/src/components/hand/handFanPresentation.ts` — the
 * sizing + vertical-metric helpers the player-hand fan renders with. React's
 * hover/drag hooks (useFanCardLayer) are deliberately absent: Svelte hand
 * hover is plain CSS on top of these same numbers.
 */

/** Width one fan may occupy (see handFanPresentation.ts). */
const HAND_FAN_WIDTH_BUDGET = "var(--hand-fan-width-budget, 92vw)";
/** The most of one card the next may be tightened to cover. */
const HAND_MAX_OVERLAP = 0.8;

/** Resting cards sit mostly below the viewport edge, matching Arena's shallow
 *  bottom ribbon while leaving the battlefield vertically unobstructed. */
export const HAND_FAN_RESTING_Y = 48;
export const HAND_FAN_HOVER_Y = 38;
export const HAND_CARD_HEIGHT_SCALE = 1.4;
const COMPACT_HEIGHT_VERTICAL_SCALE = 0.5;

export interface HandFanVerticalMetrics {
  arcScale: number;
  hoverY: number;
  restingY: number;
}

/** Short landscape viewports shrink cards to 75% of their normal size. */
export function handFanVerticalMetrics(
  isCompactHeight: boolean,
  cardScale = 1,
): HandFanVerticalMetrics {
  const viewportScale = isCompactHeight ? COMPACT_HEIGHT_VERTICAL_SCALE : 1;
  const scale = viewportScale * cardScale;
  return {
    arcScale: scale,
    hoverY: HAND_FAN_HOVER_Y * scale,
    restingY: HAND_FAN_RESTING_Y * scale,
  };
}

/** How much of one card the wide profile has the next one cover. */
function profileOverlap(totalCards: number): number {
  return totalCards > 1 ? 1 - (spreadFactor(totalCards, "wide") - 1) / (totalCards - 1) : 0;
}

/** One authoritative wide, shallow geometry profile for the player hand. */
export function handFanGeometry(
  totalCards: number,
  cardWidthVar = "--hand-card-w",
  verticalScale = 1,
  sections = 1,
) {
  const geometry = fanGeometry(totalCards, cardWidthVar, "wide");
  const maxOverlap = Number(
    Math.max(HAND_MAX_OVERLAP, profileOverlap(totalCards)).toFixed(4),
  );
  const overlap =
    cardWidthVar === "--hand-card-w" && totalCards > sections
      ? `calc(max(calc(var(${cardWidthVar}) * -${maxOverlap}), min(${geometry.overlap}, calc((${HAND_FAN_WIDTH_BUDGET} - var(${cardWidthVar})${sections > 1 ? ` * ${sections}` : ""}) / ${totalCards - sections} - var(${cardWidthVar})))))`
      : geometry.overlap;
  return {
    ...geometry,
    overlap,
    arc: (index: number) => geometry.arc(index) * verticalScale,
  };
}

/** Preserve the normal responsive hand-card size until the complete wide fan
 *  would exceed the width budget, then shrink cards just enough to fit. */
export function playerHandFanSizingStyle(totalCards: number, sections = 1): Record<string, string> {
  const spread =
    spreadFactor(totalCards, "wide") + Math.max(0, sections - 1) * profileOverlap(totalCards);
  const widthCap = `calc(${HAND_FAN_WIDTH_BUDGET} / ${spread.toFixed(2)})`;
  return {
    "--hand-card-w": `min(calc(var(--card-w) * var(--hand-card-scale)), ${widthCap})`,
    "--hand-card-h": `calc(var(--hand-card-w) * ${HAND_CARD_HEIGHT_SCALE})`,
  };
}
