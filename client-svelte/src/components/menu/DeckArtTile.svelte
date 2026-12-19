<script lang="ts">
  /**
   * DeckArtTile (port of `DeckArtTile` in `components/menu/MyDecks.tsx`):
   * real Scryfall card art for the deck's representative card, art-cropped.
   * The React client resolves through the visual-pack repository with remote
   * rungs (`useCardImage`); the port asks Scryfall's `cards/named` image
   * endpoint directly (same divergence as `lib/cards/cardImages.ts`). Like
   * React's exhausted source ladder, a failed load leaves the `alt=""` img in
   * place (invisible) over the tile gradient rather than swapping surfaces.
   */
  import type { DeckVisualIdentity } from "../../lib/deckParser";

  interface Props {
    visual: DeckVisualIdentity | null;
  }

  let { visual }: Props = $props();

  const name = $derived(visual?.name ?? "");
  const src = $derived(
    name
      ? `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}&format=image&version=art_crop`
      : null,
  );
</script>

{#if visual && src}
  <img {src} alt="" class="absolute inset-0 h-full w-full object-cover" />
{:else}
  <div class="absolute inset-0 animate-pulse bg-gray-800"></div>
{/if}
