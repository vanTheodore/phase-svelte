/**
 * Draft Kind — the pod-draft kind union, its deep-link slug, and its
 * player-facing labels (port of `components/draft/draftKind.ts`).
 *
 * LEAF MODULE BY CONSTRUCTION (same invariant as React): no store is named
 * here — the landing page needs the slug and the labels only.
 */

/** The pod-hostable draft kinds. `Quick` is the solo/AI path and has no pod. */
export type DraftKind =
  | "Premier"
  | "Traditional"
  | "Sealed"
  | "Quick"
  | "CommanderDraft"
  | "Winston";

/** `?kind=` value on `/draft-pod` that deep-links pod setup into a Commander draft. */
export const COMMANDER_DRAFT_ENTRY = "commander";

/** `?kind=` value on `/draft-pod` that deep-links pod setup into a Winston draft. */
export const WINSTON_DRAFT_ENTRY = "winston";

/** Every `?kind=` slug and the kind it deep-links. */
export const DRAFT_KIND_ENTRIES = {
  [COMMANDER_DRAFT_ENTRY]: "CommanderDraft",
  [WINSTON_DRAFT_ENTRY]: "Winston",
} as const satisfies Record<string, DraftKind>;

/** The kind a `?kind=` slug deep-links, or `null` for an absent/unknown slug. */
export function draftKindForEntry(slug: string | null): DraftKind | null {
  if (slug === null) return null;
  const entries: Readonly<Record<string, DraftKind>> = DRAFT_KIND_ENTRIES;
  return entries[slug] ?? null;
}

import * as m from "../paraglide/messages.js";

/**
 * Human-readable label for every `DraftKind`, resolved from the `draft`
 * namespace messages — single authority shared by the landing resume card and
 * (later) the pod lobby header. Total over `DraftKind`.
 */
export function draftKindLabels(): Record<Exclude<DraftKind, "Quick">, string> {
  return {
    Premier: m.draft_pod_setup_kind_premier(),
    Traditional: m.draft_pod_setup_kind_traditional(),
    Sealed: m.draft_pod_setup_kind_sealed(),
    CommanderDraft: m.draft_pod_setup_kind_commander_draft(),
    Winston: m.draft_pod_setup_kind_winston(),
  };
}
