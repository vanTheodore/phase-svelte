import type {
  ManaRestriction,
  ManaSpellGrant,
  ManaType,
  ManaUnit,
} from "../engine/types";

/**
 * Port of `client/src/viewmodel/manaPoolGroups.ts` — grouping and tooltip
 * text for the mana pool summary. The React original resolves its strings
 * through i18next (`game.manaPool.*`); this port carries the English
 * literals inline (same policy as the rest of the Svelte port's hardcoded EN).
 */

// Discriminant key of a `ManaRestriction` — the bare string for unit variants,
// or the single object key for data variants.
type ExternallyTaggedVariantName<T> = T extends string
  ? T
  : T extends Record<infer K, unknown>
    ? Extract<K, string>
    : never;

export type ManaRestrictionTag = ExternallyTaggedVariantName<ManaRestriction>;

// EN label (game.json `manaPool` group) per restriction variant.
export const RESTRICTION_LABELS: Record<ManaRestrictionTag, string> = {
  OnlyForSpell: "Spend only to cast spells",
  OnlyForSpellType: "Spend only to cast spells of a specific type",
  OnlyForCreatureType: "Spend only to cast a creature spell of the chosen type",
  OnlyForTypeSpellsOrAbilities: "Spend only on spells or abilities of a specific type",
  OnlyForTaggedActivation: "Spend only to activate abilities of a specific kind",
  OnlyForSpellWithKeywordKind: "Spend only to cast spells with a specific keyword",
  OnlyForSpellWithKeywordKindFromZone:
    "Spend only to cast keyword spells from a graveyard",
  OnlyForSpellWithManaValue: "Spend only to cast spells meeting a mana-value requirement",
  OnlyForSpellMatchingCostCriteria: "Spend only to cast spells meeting a cost requirement",
  OnlyForSpellWithColorCount:
    "Spend only to cast spells meeting a color-count requirement",
  OnlyForSpellColor: "Spend only to cast spells of the chosen color",
  OnlyForSpellFromZone: "Spend only to cast spells from an allowed zone",
  CannotCastSpellFromZone: "Can't be spent to cast spells from the named zone",
  OnlyForFaceDownSpell: "Spend only to cast face-down spells",
  OnlyForSpellProperty: "Spend only to cast spells with a specific property",
  OnlyForActivation: "Spend only to activate abilities",
  OnlyForXCosts: "Spend only on costs that include {X}",
  OnlyForAny: "Spend only on one of the listed uses",
  OnlyForSpecialAction: "Spend only on a specific special action",
  Impossible: "This mana can't be spent",
  ConvokePayment: "Convoke payment",
};

export function restrictionTag(restriction: ManaRestriction): ManaRestrictionTag {
  return typeof restriction === "string"
    ? restriction
    : (Object.keys(restriction)[0] as ManaRestrictionTag);
}

// Canonical, payload-inclusive string for a restriction — so "Legendary-only
// green" and "Creature-only green" hash to distinct group keys.
export function canonRestriction(restriction: ManaRestriction): string {
  return typeof restriction === "string" ? restriction : JSON.stringify(restriction);
}

export function canonGrant(grant: ManaSpellGrant): string {
  return typeof grant === "string" ? grant : JSON.stringify(grant);
}

const MANA_ORDER: ManaType[] = ["White", "Blue", "Black", "Red", "Green", "Colorless"];

/**
 * A run of fungible pool units — same color, spend restrictions, and spell
 * grants. Per CR 118.3a the engine treats identical units interchangeably, so
 * the UI groups them and tracks the concrete `pip_id`s (in pool order) so a
 * specific unit can be pinned for payment.
 */
export interface ManaPoolGroup {
  color: ManaType;
  restrictions: ManaRestriction[];
  grants: ManaSpellGrant[];
  /** Carries spend restrictions or spell grants — rendered distinctly. */
  special: boolean;
  /** Concrete pip ids in this group, in pool order — the pin targets. */
  pipIds: number[];
}

/**
 * Group a player's pool units by (color, restrictions, grants), excluding the
 * internal `ConvokePayment` markers (not spendable mana). Stable display order:
 * by color, with plain (unrestricted) groups before restricted/granting ones of
 * the same color.
 */
export function groupManaPoolUnits(units: ManaUnit[]): ManaPoolGroup[] {
  const groups = new Map<string, ManaPoolGroup>();
  for (const unit of units) {
    if (unit.restrictions.includes("ConvokePayment")) continue;
    const grants = unit.grants ?? [];
    const key = JSON.stringify([
      unit.color,
      [...unit.restrictions].map(canonRestriction).sort(),
      [...grants].map(canonGrant).sort(),
    ]);
    const existing = groups.get(key);
    if (existing) {
      existing.pipIds.push(unit.pip_id);
    } else {
      groups.set(key, {
        color: unit.color,
        restrictions: unit.restrictions,
        grants,
        special: unit.restrictions.length > 0 || grants.length > 0,
        pipIds: [unit.pip_id],
      });
    }
  }
  return [...groups.values()].sort((a, b) => {
    const colorDelta = MANA_ORDER.indexOf(a.color) - MANA_ORDER.indexOf(b.color);
    if (colorDelta !== 0) return colorDelta;
    return (a.special ? 1 : 0) - (b.special ? 1 : 0);
  });
}

/**
 * Human-readable tooltip for a group's restrictions and grants, or `undefined`
 * for plain mana. `CantBeCountered` is surfaced specifically (Cavern of Souls)
 * so the player knows which mana makes the spell uncounterable; other grants
 * fall back to a generic label.
 */
export function manaGroupTooltip(
  group: Pick<ManaPoolGroup, "restrictions" | "grants" | "special">,
): string | undefined {
  if (!group.special) return undefined;
  const parts = group.restrictions.map((restriction) => {
    if (typeof restriction === "object" && "OnlyForTypeSpellsOrAbilities" in restriction) {
      const { ability, spell_type } = restriction.OnlyForTypeSpellsOrAbilities;
      if (ability === "AnyNonSpellPayment") {
        return `Can't be spent to cast spells outside the ${spell_type} type.`;
      }
    }
    return RESTRICTION_LABELS[restrictionTag(restriction)];
  });
  for (const grant of group.grants) {
    parts.push(
      grant === "CantBeCountered"
        ? "Spend on this spell to make it uncounterable"
        : "Grants a property to the spell",
    );
  }
  return parts.join("; ");
}
