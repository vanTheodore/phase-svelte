import { getLocale, setLocale } from "../paraglide/runtime.js";

/**
 * Svelte-rune mirror of the Paraglide locale.
 *
 * Paraglide's runtime keeps its own (non-Svelte) signal for the active
 * locale; reading it through a `$state` here makes templates that call
 * `currentLocale()` re-render when the language changes.
 *
 * On boot the locale is restored from the same `phase-preferences`
 * localStorage record React uses (`language` key), defaulting to `en`.
 */
let locale = $state<string>(getLocale());

export function currentLocale(): string {
  return locale;
}

export function setLanguage(tag: string): void {
  if (tag === locale) return;
  // Paraglide narrows to the compiled locale union; unknown tags (e.g. a
  // preferences value from a future language) fall through to the strategy,
  // which resolves them against the compiled locales — cast for TS.
  // `reload: false` keeps the SPA alive (Paraglide defaults to a document
  // reload); templates re-render through the `locale` rune below.
  setLocale(tag as Parameters<typeof setLocale>[0], { reload: false });
  locale = tag;
  document.documentElement.lang = tag;
}

export function initLocale(): void {
  try {
    const raw = localStorage.getItem("phase-preferences");
    if (!raw) return;
    // React persists the zustand store as `{ state: {...}, version: 42 }`.
    const parsed = JSON.parse(raw) as { state?: { language?: unknown }; language?: unknown };
    const candidate = parsed.state?.language ?? parsed.language;
    if (typeof candidate === "string" && candidate) {
      setLanguage(candidate);
    }
  } catch {
    // Corrupt/absent preferences — keep the compiled default (en), as React.
  }
}
