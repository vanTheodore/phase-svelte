import type { ManaColor } from "../engine/types";

const ROOT = "/battlefield/arenas/";

/** Verbatim port of `client/src/components/board/arenaBackgrounds.ts`. */
export const ARENA_ART: Record<ManaColor, string> = {
  White: `${ROOT}angelic-sky-topdown.webp`,
  Blue: `${ROOT}ocean-temple-topdown.webp`,
  Black: `${ROOT}moon-coven-topdown.webp`,
  Red: `${ROOT}molten-topdown.webp`,
  Green: `${ROOT}elderwood-topdown.webp`,
};
