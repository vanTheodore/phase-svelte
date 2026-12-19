/**
 * External-link routing (port of `services/openExternal.ts`). The single URL
 * authority for document and direct external-link routing.
 *
 * NOTE (port scope): the React service also carries a Tauri branch
 * (`@tauri-apps/plugin-opener`); this port is web-only, so validated URLs open
 * via `window.open` exactly like React's web branch. The Tauri plugin is not a
 * dependency here (same divergence class as native file dialogs).
 */

/** Only http(s) URLs may leave the app. */
export function isOpenableExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Open a validated HTTP(S) URL in the user's default browser. */
export function openExternal(url: string): void {
  if (!isOpenableExternalUrl(url)) return;
  window.open(url, "_blank", "noopener,noreferrer");
}
