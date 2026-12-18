/**
 * Read-only persistence the draft landing page needs (port of the reader
 * slices of `services/quickDraftPersistence.ts`, `draftPersistence.ts` and
 * `gamePersistence.ts`). Writers belong to the draft flows themselves and are
 * not migrated yet; every function here only *reads* storage, validating each
 * persisted field before handing it back (user-controlled boundary).
 *
 * Storage keys and TTLs mirror `constants/storage.ts` / the React services so
 * a record written by either client reads the same way.
 */

import type { DraftKind } from "../draft/draftKind";

// ── Storage keys (constants/storage.ts) ─────────────────────────────────

const ACTIVE_QUICK_DRAFT_KEY = "phase-active-quick-draft";
const ACTIVE_DRAFT_POD_KEY = "phase-active-draft-pod";
const ACTIVE_DRAFT_GUEST_KEY = "phase-active-draft-guest";
const GAME_KEY_PREFIX = "phase-game:";

// ── TTLs (quickDraftPersistence / draftPersistence) ─────────────────────

const QUICK_DRAFT_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const HOST_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const GUEST_SESSION_TTL_MS = 4 * 60 * 60 * 1000;

// ── Types ───────────────────────────────────────────────────────────────

export type DraftRunFormat = "single" | "bo3" | "run";

export interface ActiveQuickDraftMeta {
  id: string;
  setCode: string;
  setName?: string;
  difficulty: number;
  phase: "drafting" | "opening" | "deckbuilding" | "launching" | "playing" | "complete";
  pickCount: number;
  updatedAt: number;
  runFormat?: DraftRunFormat;
  runWins?: number;
  runLosses?: number;
  runDraws?: number;
  currentGameId?: string;
  localFifoSessionId?: string;
}

export type ActiveDraftPodPhase =
  | "lobby"
  | "drafting"
  | "review"
  | "deckbuilding"
  | "pairing"
  | "matchInProgress"
  | "complete";

export interface ActiveDraftPodMeta {
  id: string;
  roomCode: string;
  kind: Exclude<DraftKind, "Quick">;
  podSize: number;
  hostDisplayName: string;
  tournamentFormat: "Swiss" | "SingleElimination";
  podPolicy: "Competitive" | "Casual";
  phase: ActiveDraftPodPhase;
  pickCount: number;
  updatedAt: number;
}

export interface ActiveDraftGuestMeta {
  roomCode: string;
  displayName: string;
  hostPeerId: string;
  timestamp: number;
  capabilityId?: string;
}

export type NativeDraftParticipant = "host" | "guest";

export interface ActiveNativeDraftPointer {
  transport: "native";
  capabilityId: string;
  endpoint: string;
  draftCode: string;
  seatIndex: number;
  participant: NativeDraftParticipant;
  timestamp: number;
}

// ── Small validators (draftPersistence primitives) ───────────────────────

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** An untagged pointer is a P2P guest's; any own `transport` key names another reader. */
function hasTransportTag(value: Record<string, unknown>): boolean {
  return Object.prototype.hasOwnProperty.call(value, "transport");
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isNonnegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

// `network/connection.ts` parseRoomCode: trimmed, upper-cased, exactly five
// characters from the room-code alphabet (no ambiguous 0/O/1/I/L).
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 5;

function parseRoomCode(input: string): string | null {
  const code = input.trim().toUpperCase();
  if (code.length !== CODE_LENGTH) return null;
  for (const ch of code) {
    if (!CODE_ALPHABET.includes(ch)) return null;
  }
  return code;
}

function isCanonicalRoomCode(value: unknown): value is string {
  return typeof value === "string" && parseRoomCode(value) === value;
}

// `config/multiplayerServer.ts` parseWebSocketUrl + canonicalNativeDraftEndpoint.
function canonicalNativeDraftEndpoint(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if ((url.protocol !== "ws:" && url.protocol !== "wss:") || !url.host) return null;
    if (url.href.includes("#")) return null;
    if (url.username !== "" || url.password !== "" || url.href.includes("?")) return null;
    return url.href;
  } catch {
    return null;
  }
}

function isCanonicalNativeEndpoint(value: unknown): value is string {
  return typeof value === "string" && canonicalNativeDraftEndpoint(value) === value;
}

function isNativeDraftParticipant(value: unknown): value is NativeDraftParticipant {
  return value === "host" || value === "guest";
}

// PERSISTABLE_DRAFT_KINDS — the pod-hostable kinds (Quick has no pod).
const PERSISTABLE_DRAFT_KINDS = [
  "Premier",
  "Traditional",
  "Sealed",
  "CommanderDraft",
  "Winston",
] as const;

function isDraftKind(value: unknown): value is Exclude<DraftKind, "Quick"> {
  return (PERSISTABLE_DRAFT_KINDS as readonly unknown[]).includes(value);
}

// ── Quick-draft active meta (quickDraftPersistence) ──────────────────────

function parseActiveMeta(raw: string | null): ActiveQuickDraftMeta | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      !isRecord(value) ||
      typeof value.id !== "string" || value.id.length === 0 ||
      typeof value.setCode !== "string" ||
      typeof value.difficulty !== "number" ||
      typeof value.pickCount !== "number" ||
      typeof value.updatedAt !== "number" ||
      (value.localFifoSessionId !== undefined &&
        (typeof value.localFifoSessionId !== "string" || value.localFifoSessionId.length === 0))
    ) {
      return null;
    }
    return value as unknown as ActiveQuickDraftMeta;
  } catch {
    return null;
  }
}

function isQuickDraftExpired(meta: ActiveQuickDraftMeta): boolean {
  return !Number.isFinite(meta.updatedAt) || Date.now() - meta.updatedAt > QUICK_DRAFT_SESSION_TTL_MS;
}

/** The saved quick-draft run, or null when absent/malformed/expired. */
export function loadActiveQuickDraft(): ActiveQuickDraftMeta | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(ACTIVE_QUICK_DRAFT_KEY);
  } catch {
    return null;
  }
  const meta = parseActiveMeta(raw);
  return meta && !isQuickDraftExpired(meta) ? meta : null;
}

// ── Pod-host active meta (draftPersistence) ─────────────────────────────

function isActiveDraftPodMeta(value: unknown): value is ActiveDraftPodMeta {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" && value.id.length > 0 &&
    isCanonicalRoomCode(value.roomCode) &&
    isDraftKind(value.kind) &&
    isPositiveInteger(value.podSize) &&
    typeof value.hostDisplayName === "string" &&
    (value.tournamentFormat === "Swiss" || value.tournamentFormat === "SingleElimination") &&
    (value.podPolicy === "Competitive" || value.podPolicy === "Casual") &&
    (value.phase === "lobby" || value.phase === "drafting" || value.phase === "review" ||
      value.phase === "deckbuilding" || value.phase === "pairing" ||
      value.phase === "matchInProgress" || value.phase === "complete") &&
    isNonnegativeInteger(value.pickCount) &&
    isPositiveFiniteNumber(value.updatedAt)
  );
}

/** The saved pod-host seat (current or within TTL), or null. */
export function loadActiveDraftPod(): ActiveDraftPodMeta | null {
  try {
    const raw = localStorage.getItem(ACTIVE_DRAFT_POD_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!isActiveDraftPodMeta(value) || Date.now() - value.updatedAt > HOST_SESSION_TTL_MS) {
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

// ── Guest seat pointer (draftPersistence) ───────────────────────────────

function isActiveDraftGuestMeta(value: unknown): value is ActiveDraftGuestMeta {
  if (!isRecord(value) || hasTransportTag(value)) return false;
  return (
    isCanonicalRoomCode(value.roomCode) &&
    isNonEmptyString(value.displayName) &&
    isNonEmptyString(value.hostPeerId) &&
    isPositiveFiniteNumber(value.timestamp) &&
    (value.capabilityId === undefined || isNonEmptyString(value.capabilityId))
  );
}

/** The saved guest seat pointer (within TTL), or null. */
export function loadActiveDraftGuest(): ActiveDraftGuestMeta | null {
  try {
    const raw = localStorage.getItem(ACTIVE_DRAFT_GUEST_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    // A tagged record belongs to its transport's reader, never to this one.
    if (isRecord(value) && hasTransportTag(value)) return null;
    if (!isActiveDraftGuestMeta(value)) return null;
    if (Date.now() - value.timestamp > GUEST_SESSION_TTL_MS) return null;
    return value;
  } catch {
    return null;
  }
}

// ── Native (server-hosted) draft pointer (draftPersistence) ─────────────

function isActiveNativeDraftPointer(value: unknown): value is ActiveNativeDraftPointer {
  return (
    isRecord(value) &&
    value.transport === "native" &&
    isNonEmptyString(value.capabilityId) &&
    isCanonicalNativeEndpoint(value.endpoint) &&
    isNonEmptyString(value.draftCode) &&
    isNonnegativeInteger(value.seatIndex) &&
    isNativeDraftParticipant(value.participant) &&
    isPositiveFiniteNumber(value.timestamp)
  );
}

export type ActiveNativeDraftLoadResult =
  | { type: "absent" }
  | { type: "lapsed"; pointer: ActiveNativeDraftPointer }
  | { type: "present"; pointer: ActiveNativeDraftPointer }
  | { type: "invalid" };

/**
 * Reads the native-seat pointer from the shared guest key without mutating it.
 * A tagged `transport: "native"` record is this reader's; an untagged one is a
 * P2P guest's (absent here). Lapsed = older than the guest TTL.
 */
export function inspectActiveNativeDraft(): ActiveNativeDraftLoadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(ACTIVE_DRAFT_GUEST_KEY);
  } catch {
    return { type: "absent" };
  }
  if (raw === null) return { type: "absent" };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { type: "absent" };
  }
  if (!isRecord(value) || !hasTransportTag(value) || value.transport !== "native") {
    return { type: "absent" };
  }
  if (!isActiveNativeDraftPointer(value)) return { type: "invalid" };
  return {
    type: Date.now() - value.timestamp > GUEST_SESSION_TTL_MS ? "lapsed" : "present",
    pointer: value,
  };
}

// ── Saved-game probe (gamePersistence.loadGame) ─────────────────────────

/**
 * Whether a saved game record exists for `gameId` (the landing page's
 * mid-match label reads only existence). Same IndexedDB store idb-keyval's
 * `createStore("phase-game-state", "phase-game-state")` opens, read with a
 * minimal raw request — no idb-keyval dependency in the Svelte port.
 */
export async function hasSavedGame(gameId: string): Promise<boolean> {
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("phase-game-state");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const found = await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction("phase-game-state", "readonly");
      const get = tx.objectStore("phase-game-state").get(GAME_KEY_PREFIX + gameId);
      get.onsuccess = () => resolve(get.result !== undefined);
      get.onerror = () => reject(get.error);
      tx.onabort = () => reject(tx.error);
    });
    db.close();
    return found;
  } catch {
    /* An IndexedDB failure is not evidence of absence for callers that can
       wait; the landing label treats it as "no mid-match save" like React's
       best-effort `loadGame`. */
    return false;
  }
}
