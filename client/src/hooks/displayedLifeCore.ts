import type { TFunction } from "i18next";
import type { GameState, LifeProjection, PlayerId } from "../adapter/types.ts";
import { LIFE_TIER_TEXT_CLASS } from "../viewmodel/lifeBar.ts";

/**
 * What a life readout shows: the engine-marked `∞`, or a finite total, with the
 * engine's projection of it where one was published.
 */
export type LifeReadout =
  | { magnitude: "Unbounded"; projection?: LifeProjection }
  | { magnitude: "Finite"; life: number; projection?: LifeProjection };

/**
 * CR 119.3 + CR 732.2a: the committed snapshot's readout for a seat — the single client authority
 * for whether a life total is `∞`, read from the engine's `derived.life_magnitude`.
 * Shared seats read the engine-published side current, never their stored share.
 */
export function lifeReadout(
  gameState: GameState | null | undefined,
  playerId: PlayerId,
): LifeReadout {
  const projection = gameState?.derived?.life_projections?.[String(playerId)];
  if (gameState?.derived?.life_magnitude?.[String(playerId)] === "Unbounded") {
    return { magnitude: "Unbounded", projection };
  }
  const shared = gameState?.derived?.shared_life
    ?.find((side) => side.members.includes(playerId));
  if (shared) return { magnitude: "Finite", life: shared.current, projection };
  return {
    magnitude: "Finite",
    life: gameState?.players.find((player) => player.id === playerId)?.life ?? 0,
    projection,
  };
}

/** Resolve the landed engine reading only while it belongs to the current commit. */
export function displayedLifeReadout(
  gameState: GameState | null | undefined,
  playerId: PlayerId,
  displayedLife: { epoch: number; totals: ReadonlyMap<number, import("../adapter/types.ts").ReportedLife> } | null,
  engineCommitEpoch: number,
): LifeReadout {
  const readout = lifeReadout(gameState, playerId);
  if (readout.magnitude === "Unbounded" || !displayedLife || displayedLife.epoch !== engineCommitEpoch) return readout;
  const landed = displayedLife.totals.get(playerId);
  return landed === undefined ? readout : { magnitude: "Finite", life: landed.total, projection: landed.projection };
}

export function formatLifeReadout(readout: LifeReadout): string {
  switch (readout.magnitude) {
    case "Unbounded":
      return "∞";
    case "Finite":
      return String(readout.life);
  }
}

export function lifeReadoutTitle(
  t: TFunction<"game">,
  readout: LifeReadout,
): string | undefined {
  return readout.magnitude === "Unbounded"
    ? t("badges.unboundedTooltip", { resource: t("badges.unboundedLife") })
    : undefined;
}

/** The number's colour for the engine's tier; none where the engine published none. */
export function lifeTierClass(readout: LifeReadout): string {
  return readout.projection ? LIFE_TIER_TEXT_CLASS[readout.projection.tier] : "";
}
