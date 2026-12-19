import { openExternal } from "./openExternal";

/**
 * Shared social-link constants and click interceptor (port of the helper part
 * of `components/chrome/socialLinks.tsx`; the glyphs live in SocialBar.svelte).
 */
export const GITHUB_URL = "https://github.com/phase-rs/phase";

/** Intercept the click so external links open via the platform shell rather
 *  than navigating the SPA. */
export function social(url: string) {
  return (e: MouseEvent) => {
    e.preventDefault();
    openExternal(url);
  };
}
