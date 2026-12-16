import { audioManager } from "../../audio/AudioManager.ts";
import { showsDamageNumber } from "../lifePop.ts";
import { stepLandings } from "../stepLandings.ts";
import type { StepEffect } from "../types.ts";
import type { ChoreographyContext } from "../presenters/types.ts";

/** The shared registry's paired-hit routing, independent of its rendering host. */
export function routeDamageHit(effect: StepEffect, context: ChoreographyContext, strikes: (hit: StepEffect) => boolean): { deferred: boolean; onImpact?: () => void } {
  const { event } = effect;
  if (event.type !== "DamageDealt") return { deferred: false };
  const landings = stepLandings(context.stepEffects);
  const lead = landings.pairLead(effect, strikes);
  const onImpact = landings.registerHit(effect, () => {
    const position = context.classic.damageTargetPosition(event.data.target);
    if (lead) {
      audioManager.playSfx("DamageDealt");
      context.classic.spawnFloat(position, -event.data.amount, "#ef4444");
      return;
    }
    context.classic.landDamageHit(position, event.data.amount, "Player" in event.data.target,
      showsDamageNumber(context.stepEffects, event.data.target), landings.exchangeAmount(effect));
  });
  if (lead) { landings.whenHit(lead, onImpact); return { deferred: true, onImpact }; }
  return { deferred: false, onImpact };
}
