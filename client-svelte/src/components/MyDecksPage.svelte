<script lang="ts">
  /**
   * `/my-decks` (port of `pages/MyDecksPage.tsx`): the deck library manage
   * surface in a stacked MenuShell. ScreenChrome/MenuParticles render null
   * inside the shell (the rail + ChromeControls own the chrome and the shell
   * paints the scene), so neither mounts here. The card-DB warm() call is
   * moot until the deck subsystem lands (see MyDecks.svelte).
   */
  import { router } from "../lib/router.svelte";
  import MenuShell from "./menu/MenuShell.svelte";
  import MyDecks from "./menu/MyDecks.svelte";
  import * as m from "../lib/paraglide/messages.js";

  function handleCreateDeck(): void {
    router.navigate("/deck-builder?create=1&returnTo=%2Fmy-decks");
  }

  function handleEditDeck(name: string): void {
    router.navigate(`/deck-builder?deck=${encodeURIComponent(name)}&returnTo=%2Fmy-decks`);
  }
</script>

<MenuShell
  eyebrow={m.myDecksPage_eyebrow()}
  title={m.myDecksPage_title()}
  description={m.myDecksPage_description()}
  layout="stacked"
>
  <MyDecks onCreateDeck={handleCreateDeck} onEditDeck={handleEditDeck} />
</MenuShell>
