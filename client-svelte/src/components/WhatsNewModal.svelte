<script lang="ts">
  import { game } from "../lib/store/game.svelte";
  import ChangelogBody from "./ChangelogBody.svelte";

  /**
   * What's New modal — the Svelte port of modal/WhatsNewModal.tsx on the
   * DialogShell card (static classes verbatim; framer drag/peek omitted):
   * sticky search + pager toolbar, 10 entries per page, tag chips, and the
   * line-clamped body with a Show more/less toggle.
   */

  const PAGE_SIZE = 10;

  const TAG_META: Record<string, { label: string; chipClass: string }> = {
    "new-cards": { label: "New Cards", chipClass: "bg-emerald-500/15 text-emerald-300" },
    "card-fixes": { label: "Card Fixes", chipClass: "bg-amber-500/15 text-amber-300" },
    gameplay: { label: "Gameplay", chipClass: "bg-rose-500/15 text-rose-300" },
    interface: { label: "Interface", chipClass: "bg-sky-500/15 text-sky-300" },
    localization: { label: "Localization", chipClass: "bg-violet-500/15 text-violet-300" },
    ai: { label: "AI", chipClass: "bg-cyan-500/15 text-cyan-300" },
    multiplayer: { label: "Multiplayer", chipClass: "bg-fuchsia-500/15 text-fuchsia-300" },
  };

  let query = $state("");
  let page = $state(1);

  const entries = $derived(game.changelogEntries);
  const loading = $derived(game.changelogLoading);
  const failed = $derived(game.changelogFailed);
  const hasEntries = $derived(entries.length > 0);

  // Case-insensitive substring match over title, body, and tag labels.
  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((entry) => {
      const tagLabels = entry.tags.map((tag) => TAG_META[tag]?.label ?? tag).join(" ");
      const haystack = `${entry.title}\n${entry.body}\n${tagLabels}`.toLowerCase();
      return haystack.includes(q);
    });
  });

  const pageCount = $derived(Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  // Clamp defensively: a shrinking result set must never strand an empty page.
  const current = $derived(Math.min(page, pageCount));
  const visible = $derived(filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE));

  // A new query restarts paging from the top.
  $effect(() => {
    void query;
    page = 1;
  });

  function formatDate(iso: string): string {
    // Pin to local midnight so the date never slips a day across timezones.
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric" });
  }

  function close() {
    game.toggleWhatsNew();
  }

  function retry() {
    void game.loadChangelogEntries();
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") close();
  }
</script>

<svelte:window onkeydown={onKey} />

{#if game.whatsNewOpen}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="overlay" onclick={close} role="presentation">
    <div
      class="card lg:max-w-3xl"
      role="dialog"
      aria-modal="true"
      aria-label="What's New"
      tabindex="-1"
      onclick={(e) => e.stopPropagation()}
      onkeydown={() => {}}
    >
      <header class="dialog-header">
        <div class="eyebrow">phase.rs</div>
        <h2 class="title">What's New</h2>
        <button class="close" onclick={close} title="Close (Esc)" aria-label="Close">✕</button>
      </header>

      <div class="body">
        {#if hasEntries}
          <!-- Sticky toolbar: search + paging stay pinned while the list scrolls. -->
          <div class="toolbar">
            <div class="search-wrap">
              <input
                type="search"
                class="search"
                bind:value={query}
                placeholder="Search updates…"
                aria-label="Search updates…"
              />
              <svg
                class="search-icon"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fill-rule="evenodd"
                  d="M9 3.5a5.5 5.5 0 1 0 3.4 9.82l3.64 3.64a.75.75 0 1 0 1.06-1.06l-3.64-3.64A5.5 5.5 0 0 0 9 3.5ZM5 9a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z"
                  clip-rule="evenodd"
                />
              </svg>
            </div>

            {#if pageCount > 1}
              <div class="pager">
                <button
                  class="pager-btn"
                  disabled={current <= 1}
                  onclick={() => (page = Math.max(1, current - 1))}
                >
                  Previous
                </button>
                <span class="page-status">Page {current} of {pageCount}</span>
                <button
                  class="pager-btn"
                  disabled={current >= pageCount}
                  onclick={() => (page = Math.min(pageCount, current + 1))}
                >
                  Next
                </button>
              </div>
            {/if}
          </div>
        {/if}

        <div class="content">
          {#if loading}
            <div class="center">
              <div class="spinner" role="status" aria-label="Loading updates"></div>
            </div>
          {:else if failed}
            <div class="center gap-3">
              <p class="failed-text">Couldn't load updates. Check your connection and try again.</p>
              <button class="ghost-btn" onclick={retry}>Try again</button>
            </div>
          {:else if !hasEntries}
            <p class="center-text">No updates yet — check back soon.</p>
          {:else if filtered.length === 0}
            <p class="center-text">No updates match your search.</p>
          {:else}
            <ul class="entries">
              {#each visible as entry (entry.id)}
                <li class="entry">
                  <div class="entry-head">
                    <h3 class="entry-title">{entry.title}</h3>
                    <time class="entry-date" datetime={entry.date}>{formatDate(entry.date)}</time>
                  </div>

                  {#if entry.tags.length > 0}
                    <div class="entry-tags">
                      {#each entry.tags as tag (tag)}
                        <span
                          class="chip {TAG_META[tag]?.chipClass ?? 'bg-white/10 text-slate-300'}"
                        >
                          {TAG_META[tag]?.label ?? tag}
                        </span>
                      {/each}
                    </div>
                  {/if}

                  <ChangelogBody body={entry.body} />

                  {#if entry.discordUrl}
                    <a
                      class="discord"
                      href={entry.discordUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Read on Discord
                    </a>
                  {/if}
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(3, 5, 12, 0.55);
    padding: 0.5rem;
    padding-left: max(env(safe-area-inset-left), 0.5rem);
    padding-right: max(env(safe-area-inset-right), 0.5rem);
  }

  @media (min-width: 1024px) {
    .overlay {
      padding-top: 1.5rem;
      padding-bottom: 1.5rem;
      padding-left: max(env(safe-area-inset-left), 1rem);
      padding-right: max(env(safe-area-inset-right), 1rem);
    }
  }

  .card {
    position: relative;
    z-index: 10;
    display: flex;
    flex-direction: column;
    width: 100%;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    border-radius: 16px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    background: rgba(11, 16, 32, 0.96);
    box-shadow: 0 28px 80px rgba(0, 0, 0, 0.42);
    backdrop-filter: blur(8px);
    max-height: calc(100dvh - 1rem - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    animation: dialog-in 0.18s ease-out;
  }

  @media (min-width: 1024px) {
    .card {
      border-radius: 24px;
      max-height: calc(100dvh - 3rem - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    }
  }

  @keyframes dialog-in {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.985);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .card {
      animation: none;
    }
  }

  .dialog-header {
    position: relative;
    flex-shrink: 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    padding: 12px;
  }

  @media (min-width: 1024px) {
    .dialog-header {
      padding: 20px;
    }
  }

  .eyebrow {
    font-size: 0.68rem;
    text-transform: uppercase;
    letter-spacing: 0.22em;
    color: var(--color-fg-meta, #64748b);
  }

  .title {
    margin: 4px 0 0;
    font-size: 16px;
    font-weight: 600;
    color: #fff;
  }

  @media (min-width: 1024px) {
    .title {
      font-size: 20px;
    }
  }

  .close {
    position: absolute;
    right: 8px;
    top: 8px;
    z-index: 20;
    width: 32px;
    height: 32px;
    display: grid;
    place-items: center;
    border-radius: 9999px;
    color: var(--color-fg-muted, #94a3b8);
    font-size: 14px;
    transition:
      background-color 0.15s,
      color 0.15s;
  }

  .close:hover {
    background: rgba(255, 255, 255, 0.1);
    color: #fff;
  }

  @media (min-width: 1024px) {
    .close {
      right: 12px;
      top: 12px;
    }
  }

  .body {
    position: relative;
    min-height: 44px;
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
  }

  .toolbar {
    position: sticky;
    top: 0;
    z-index: 10;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    background: rgba(11, 16, 32, 0.96);
    backdrop-filter: blur(6px);
    padding: 12px;
  }

  @media (min-width: 1024px) {
    .toolbar {
      padding: 12px 20px;
    }
  }

  .search-wrap {
    position: relative;
  }

  .search {
    width: 100%;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    background: rgba(255, 255, 255, 0.04);
    padding: 8px 12px 8px 36px;
    font-size: 14px;
    color: var(--color-fg, #e2e8f0);
  }

  .search::placeholder {
    color: var(--color-fg-meta, #64748b);
  }

  .search:focus {
    border-color: rgba(255, 255, 255, 0.25);
    outline: none;
  }

  .search-icon {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    width: 16px;
    height: 16px;
    color: var(--color-fg-meta, #64748b);
    pointer-events: none;
  }

  .pager {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 12px;
    gap: 8px;
  }

  .pager-btn {
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 8px;
    padding: 6px 12px;
    font-size: 12px;
    font-weight: 500;
    color: var(--color-fg, #e2e8f0);
    transition: background-color 0.15s;
  }

  .pager-btn:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.1);
  }

  .pager-btn:disabled {
    cursor: not-allowed;
    opacity: 0.4;
  }

  .page-status {
    font-size: 12px;
    color: var(--color-fg-meta, #64748b);
  }

  .content {
    padding: 12px;
  }

  @media (min-width: 1024px) {
    .content {
      padding: 16px 20px;
    }
  }

  .center {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 48px 0;
  }

  .center.gap-3 {
    gap: 12px;
  }

  .spinner {
    width: 28px;
    height: 28px;
    border-radius: 9999px;
    border: 2px solid var(--color-slate-600, #475569);
    border-top-color: #fff;
    animation: spin 0.7s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .failed-text,
  .center-text {
    font-size: 14px;
    color: var(--color-fg-muted, #94a3b8);
  }

  .center-text {
    padding: 40px 0;
    text-align: center;
  }

  .ghost-btn {
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 8px;
    padding: 8px 16px;
    font-size: 14px;
    font-weight: 500;
    color: var(--color-fg, #e2e8f0);
    transition: background-color 0.15s;
  }

  .ghost-btn:hover {
    background: rgba(255, 255, 255, 0.1);
  }

  .entries {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .entry {
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    padding-bottom: 24px;
  }

  .entry:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }

  .entry-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    column-gap: 12px;
    row-gap: 4px;
  }

  .entry-title {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: #fff;
  }

  @media (min-width: 1024px) {
    .entry-title {
      font-size: 18px;
    }
  }

  .entry-date {
    font-size: 12px;
    color: var(--color-fg-meta, #64748b);
  }

  .entry-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
  }

  .chip {
    border-radius: 9999px;
    padding: 2px 8px;
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .discord {
    display: inline-block;
    margin-top: 12px;
    font-size: 12px;
    font-weight: 500;
    color: #a5b4fc;
    text-decoration: none;
  }

  .discord:hover {
    text-decoration: underline;
    color: #c7d2fe;
  }
</style>
