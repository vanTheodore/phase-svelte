/**
 * Every attribute an anchor selector in this module identifies a card surface
 * by, in one list. A copied surface — a lifted swing, a screenshot clone — must
 * strip all of them from its whole subtree, or a flight, tag or pile lookup
 * lands on the copy instead of the card. `id` is here for the element-id
 * lookups outside these selectors; the hover/preview markers are the pickers'
 * identity for the same reason.
 */
export const CARD_SURFACE_IDENTITY_ATTRIBUTES = [
  "data-object-id",
  "data-permanent-card",
  "data-grouped-ids",
  "data-exile-ghost",
  "data-zone-fan-card",
  "data-hand-card",
  "data-opponent-hand-card",
  "data-library-pile",
  "data-graveyard-pile",
  "data-exile-pile",
  "data-stack-entry",
  "data-player-hud",
  "data-card-hover",
  "data-card-preview",
  "id",
] as const;

