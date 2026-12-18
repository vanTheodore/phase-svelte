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
    if (full === this.path + this.search) return;
    if (opts?.replace) {
      window.history.replaceState(null, "", full);
    } else {
      window.history.pushState(null, "", full);
    }
    this.path = url.pathname;
    this.search = url.search;
  }

  /** Parsed query params, re-read from `search` on every access (reactive). */
  get params(): URLSearchParams {
    void this.search;
    return new URLSearchParams(this.search);
  }
}

export const router = new Router();
