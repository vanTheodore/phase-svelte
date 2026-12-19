<script lang="ts">
  /**
   * FeedDeckTile (port of `FeedDeckTile` in `components/menu/MyDecks.tsx`):
   * a DeckTile driven directly by a feed deck entry (adopt to copy it into
   * the user's library).
   */
  import type { FeedDeck } from "../../lib/services/feedTypes";
  import DeckTile from "./DeckTile.svelte";

  interface Props {
    deck: FeedDeck;
    isActive: boolean;
    onTileClick: (deckName: string) => void;
    onAdopt: (deckName: string) => void;
  }

  let { deck, isActive, onTileClick, onAdopt }: Props = $props();
</script>

<DeckTile
  deckName={deck.name}
  {isActive}
  onClick={() => onTileClick(deck.name)}
  onAdopt={() => onAdopt(deck.name)}
  hideFeedBadge
  feedDeckOverride={deck}
/>
