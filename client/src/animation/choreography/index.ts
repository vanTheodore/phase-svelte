// ─── Choreography registry ───
// One module per event kind, dispatched by event type. The host never switches
// on an event itself; it calls `presentEffect`, which offers the event to the
// card VFX layer first and otherwise runs the event's Classic choreography.

import { cardVfxSpecFor } from "../../components/animation/cardVfx/cardVfxSpecs.ts";
import { useAnimationStore } from "../../stores/animationStore.ts";
import { useGameStore } from "../../stores/gameStore.ts";
import type { AnimationEvent, StepEffect } from "../types.ts";
import type { Choreography, ChoreographyContext } from "../presenters/types.ts";
import { stepLandings } from "../stepLandings.ts";
import { presentCardsRevealed } from "./cardsRevealed.ts";
import { presentDamageDealt } from "./damageDealt.ts";
import { routeDamageHit } from "./damageRouting.ts";
import { presentDestruction } from "./destruction.ts";
import { presentGroupedDamageFlurry } from "./groupedDamageFlurry.ts";
import { presentLifeChanged } from "./lifeChanged.ts";
import { presentMelded } from "./melded.ts";
import { presentPowerToughnessChanged } from "./powerToughnessChanged.ts";
import { presentSpellCast } from "./spellCast.ts";
import { presentTokenCreated } from "./tokenCreated.ts";
import { presentTurnStarted } from "./turnStarted.ts";
import { presentZoneChanged } from "./zoneChanged.ts";

const CHOREOGRAPHIES: Partial<Record<AnimationEvent["type"], Choreography>> = {
  GroupedDamageFlurry: presentGroupedDamageFlurry,
  DamageDealt: presentDamageDealt,
  LifeChanged: presentLifeChanged,
  PowerToughnessChanged: presentPowerToughnessChanged,
  CreatureDestroyed: presentDestruction,
  PermanentSacrificed: presentDestruction,
  SpellCast: presentSpellCast,
  TurnStarted: presentTurnStarted,
  ZoneChanged: presentZoneChanged,
  Melded: presentMelded,
  TokenCreated: presentTokenCreated,
  CardsRevealed: presentCardsRevealed,
};

function presentClassicEffect(effect: StepEffect, context: Parameters<Choreography>[1]): void {
  CHOREOGRAPHIES[effect.event.type]?.(effect, context);
}

/** One step's events, built once per step: a 2,000-effect mass pump would otherwise copy the list for every effect. */
const stepEventsByStep = new WeakMap<readonly StepEffect[], AnimationEvent[]>();
function stepEventsOf(stepEffects: readonly StepEffect[]): AnimationEvent[] {
  let events = stepEventsByStep.get(stepEffects);
  if (!events) stepEventsByStep.set(stepEffects, events = stepEffects.map((stepEffect) => stepEffect.event));
  return events;
}

/** Present one step effect: the card VFX layer's spec, or its Classic
 *  choreography. The layer runs the Classic effect itself when it declines, so
 *  each effect is shown exactly once. */
export function presentEffect(effect: StepEffect, context: ChoreographyContext): void {
  const { event } = effect;
  const landings = stepLandings(context.stepEffects);
  const offeredAtMs = performance.now();
  const classic = () => {
    if (context.presentationLifetime?.aborted) return;
    if (event.type === "DamageDealt" && !landings.isPending(effect)) return;
    presentClassicEffect(effect, { ...context, landings, elapsedMs: performance.now() - offeredAtMs });
  };
  const specFor = ({ event }: StepEffect) => context.cardVfx.available
    ? cardVfxSpecFor(event, {
        pre: useGameStore.getState().gameState,
        post: useAnimationStore.getState().animationNewState,
        pace: context.pace,
        owningStepMs: context.owningStepMs,
        snapshotSeq: context.snapshotSeq,
        stepEvents: stepEventsOf(context.stepEffects),
      })
    : null;
  const { deferred, onImpact } = routeDamageHit(effect, context, (hit) => specFor(hit) !== null);
  if (deferred) return;
  const spec = specFor(effect);
  // Every damage presenter reports through the same once-only landing.
  if (!spec) classic();
  else context.cardVfx.present(
    spec.kind === "damage" ? { ...spec, awaited: () => landings.isPending(effect) } : spec,
    classic,
    onImpact,
  );
}
