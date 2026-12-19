<script lang="ts">
  /**
   * FeedAttribution (port of `components/menu/FeedAttribution.tsx`): linked
   * credit to a feed's data provider, shown wherever the feed's decks are
   * listed.
   */
  import * as m from "../../lib/paraglide/messages.js";

  interface Props {
    attribution: { name: string; url: string };
  }

  let { attribution }: Props = $props();
</script>

<p class="mt-0.5 text-xs text-slate-500">
  {m.feedManager_dataProvidedBy()}
  {" "}
  <a
    href={attribution.url}
    target="_blank"
    rel="noopener noreferrer"
    class="text-slate-300 underline hover:text-white"
  >
    {attribution.name}
  </a>
</p>
