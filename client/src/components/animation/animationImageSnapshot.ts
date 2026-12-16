import type { CardPrinting, GameObject, TokenImageRef } from "../../adapter/types.ts";
import { objectImageProps } from "../../services/cardImageLookup.ts";
import type { TokenSearchFilters } from "../../services/scryfall.ts";

export interface AnimationImageSnapshot {
  objectId: number;
  cardName: string;
  faceIndex: number;
  oracleId?: string;
  faceName?: string;
  isToken: boolean;
  tokenFilters?: TokenSearchFilters;
  tokenImageRef?: TokenImageRef | null;
  /** Captured visible carrier value; the viewer preference stays live in the facade. */
  ownerPrinting?: CardPrinting | null;
}

export function visibleAnimationImageSnapshot(
  object: GameObject | undefined,
): AnimationImageSnapshot | null {
  if (object?.display_visible_to_viewer !== true) return null;

  const {
    cardName,
    faceIndex,
    oracleId,
    faceName,
    isToken,
    tokenFilters,
    tokenImageRef,
    ownerPrinting,
  } = objectImageProps(object);
  return {
    objectId: object.id,
    cardName,
    faceIndex,
    oracleId,
    faceName,
    isToken,
    tokenFilters,
    tokenImageRef,
    ownerPrinting,
  };
}

