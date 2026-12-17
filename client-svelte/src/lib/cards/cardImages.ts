/**
 * Card image resolution — mirrors the React client's pipeline
 * (`services/cardImageLookup.ts` + `services/scryfall.ts`) at its simplest:
 * the same Scryfall hosts, the same official card back.
 *
 * The React client resolves via the bundled 36 MB `scryfall-data.json`
 * catalog; the Svelte port asks Scryfall's documented `cards/named` image
 * endpoint directly at runtime and falls back to the painted placeholder
 * frame when offline.
 */

/** The exact card back the React client ships (Scryfall's official back). */
export const CARD_BACK_URL =
  "https://backs.scryfall.io/normal/0/a/0aeebaf5-8c7d-4636-9e82-8c27447861f7.jpg";

/** Normal-size card face for an exact oracle card name. */
export function cardFaceUrl(name: string): string {
  return `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}&format=image&version=normal`;
}
