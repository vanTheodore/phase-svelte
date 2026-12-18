/**
 * Effective-offline policy (port of `stores/connectivityStore.ts`): a persisted
 * `forcedOffline` preference OR a browser-reported offline state. Only the
 * policy axis (`effectiveOffline`) is exposed — draft landing tiles gate their
 * start actions on it, exactly like React's `useEffectiveOffline()`.
 */

const CONNECTIVITY_STORAGE_KEY = "phase-connectivity-v1";

function browserIsOnline(): boolean {
  return typeof navigator === "undefined" || typeof navigator.onLine !== "boolean"
    ? true
    : navigator.onLine;
}

function readForcedOffline(): boolean {
  try {
    const raw = localStorage.getItem(CONNECTIVITY_STORAGE_KEY);
    if (!raw) return false;
    const value: unknown = JSON.parse(raw);
    return typeof value === "object" && value !== null && (value as { forcedOffline?: unknown }).forcedOffline === true;
  } catch {
    return false;
  }
}

class ConnectivityStore {
  /** User preference persisted across launches (React persist partialize). */
  forcedOffline = $state(readForcedOffline());
  /** Current browser-reported connectivity; never persisted. */
  browserOnline = $state(browserIsOnline());

  constructor() {
    window.addEventListener("online", () => { this.browserOnline = true; });
    window.addEventListener("offline", () => { this.browserOnline = false; });
  }

  /** React `selectEffectiveOffline`: forced OR browser-down. */
  get effectiveOffline(): boolean {
    return this.forcedOffline || !this.browserOnline;
  }

  setForcedOffline(forcedOffline: boolean): void {
    if (this.forcedOffline === forcedOffline) return;
    this.forcedOffline = forcedOffline;
    try {
      localStorage.setItem(CONNECTIVITY_STORAGE_KEY, JSON.stringify({ forcedOffline }));
    } catch {
      /* storage unavailable — the in-memory preference still applies */
    }
  }
}

export const connectivity = new ConnectivityStore();
