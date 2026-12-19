/**
 * History-API router (port of the react-router surface this app touches:
 * `useLocation`/`useNavigate`/`useSearchParams`/`useSearchParams` setters).
 *
 * Paths are plain `location.pathname` strings — no hash fallback: the vite dev
 * server (and any SPA host) serves index.html for unknown paths, exactly like
 * React's BrowserRouter on :5180. Module-level singleton: one route record
 * shared by App.svelte (page switch), Rail.svelte (active item) and pages
 * (navigate on click).
 */

export interface NavigateOptions {
  /** Replace the history entry instead of pushing (React `replace: true`). */
  replace?: boolean;
  /** History-entry state (React `navigate(..., { state })`). `null` clears it. */
  state?: Record<string, unknown> | null;
}

function readPath(): string {
  return window.location.pathname;
}

function readSearch(): string {
  return window.location.search;
}

class Router {
  /** Reactive current pathname (e.g. `/`, `/draft`, `/my-decks`). */
  path = $state(readPath());
  /** Reactive raw query string including `?` (empty when absent). */
  search = $state(readSearch());

  constructor() {
    window.addEventListener("popstate", () => {
      this.path = readPath();
      this.search = readSearch();
    });
  }

  /**
   * Navigate to a path (+ optional query). Pushes a history entry (or replaces
   * with `{ replace: true }`) and updates the reactive route record.
   */
  navigate(to: string, opts?: NavigateOptions): void {
    const url = new URL(to, window.location.origin);
    const full = url.pathname + url.search;
    const state = opts?.state === undefined ? null : opts.state;
    if (full === this.path + this.search) {
      // Same URL: only entry state can change (React replaces state even when
      // the location is identical — used by /open-desktop's hand-off marking).
      if (opts?.state !== undefined) window.history.replaceState(state, "", full);
      return;
    }
    if (opts?.replace) {
      window.history.replaceState(state, "", full);
    } else {
      window.history.pushState(state, "", full);
    }
    this.path = url.pathname;
    this.search = url.search;
  }

  /** Current history-entry state (React `location.state`), `null` when unset. */
  get historyState(): Record<string, unknown> | null {
    return (window.history.state ?? null) as Record<string, unknown> | null;
  }

  /** Parsed query params, re-read from `search` on every access (reactive). */
  get params(): URLSearchParams {
    void this.search;
    return new URLSearchParams(this.search);
  }
}

export const router = new Router();
