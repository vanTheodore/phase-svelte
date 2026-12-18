import type { ObjectId } from "../engine/types";

/** Port of `utils/objectAnchorSelector.ts` (verbatim). */
export function objectAnchorSelector(objectId: ObjectId): string {
  return `[data-object-id="${objectId}"], [data-grouped-ids~="${objectId}"]`;
}

const ARROW_SCROLLPORTS =
  "[data-stack-pile-scroller], [data-opponent-rows-scroller], [data-card-swing-clip]";

/**
 * Port of `utils/visibleRect.ts` (verbatim): clip an arrow anchor to its
 * vertical scrollports. A partly hidden card uses its visible band; a wholly
 * hidden card uses the nearest scrollport edge.
 */
export function visibleRect(element: Element): DOMRect {
  let rect = element.getBoundingClientRect();
  for (
    let scroller = element.closest(ARROW_SCROLLPORTS);
    scroller;
    scroller = scroller.parentElement?.closest(ARROW_SCROLLPORTS) ?? null
  ) {
    const band = scroller.getBoundingClientRect();
    const top = Math.min(Math.max(rect.top, band.top), band.bottom);
    const bottom = Math.max(Math.min(rect.bottom, band.bottom), band.top);
    rect = new DOMRect(rect.left, top, rect.width, bottom - top);
  }
  return rect;
}

export interface Pos {
  x: number;
  y: number;
}

/**
 * Port of `arcPath` from hooks/useAttackerArrowPositions.ts (verbatim):
 * quadratic Bézier arc between two points — perpendicular offset proportional
 * to distance, capped at 80px.
 */
export function arcPath(from: Pos, to: Pos): string {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.sqrt(dx * dx + dy * dy) || 1;
  const offset = Math.min(80, dist * 0.3);
  const nx = -dy / dist;
  const ny = dx / dist;
  return `M ${from.x} ${from.y} Q ${mx + nx * offset} ${my + ny * offset} ${to.x} ${to.y}`;
}

/** 1v1 check — React `isOneOnOne` (seat count === 2); the demo table is 2p. */
export function isOneOnOne(playerCount: number): boolean {
  return playerCount === 2;
}
