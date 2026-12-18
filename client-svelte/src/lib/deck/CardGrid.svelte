<script lang="ts">
  import type { ScryfallCard } from '../../../../client/src/services/scryfall';
  import type { GameFormat } from '../../../../client/src/adapter/types';
  import CardGridTile from './CardGridTile.svelte';
  let { cards, format, counts, canAdd, onAdd }: { cards: ScryfallCard[]; format: GameFormat | 'all'; counts: ReadonlyMap<string, number>; canAdd: (card: ScryfallCard) => boolean; onAdd: (card: ScryfallCard) => void } = $props();
</script>
<div class="grid auto-rows-min grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2 overflow-y-auto p-2 sm:grid-cols-[repeat(auto-fill,minmax(130px,1fr))]" data-card-grid>
  {#each cards as card (card.id ?? card.name)}<CardGridTile {card} {format} count={counts.get(card.name) ?? 0} canAdd={canAdd(card)} {onAdd} />{/each}
</div>
