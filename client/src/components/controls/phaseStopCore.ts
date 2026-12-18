import type { Phase, PhaseStop, PhaseStopScope } from '../../adapter/types';

/** Cycle the same stop scopes in both renderers; engine preference sync remains authoritative. */
export function cyclePhaseStops(stops: PhaseStop[], phase: Phase): PhaseStop[] {
  const stop = stops.find(item => item.phase === phase);
  if (!stop) return [...stops, { phase, scope: 'AllTurns' }];
  const next: PhaseStopScope | null = stop.scope === 'AllTurns' ? 'OwnTurn' : stop.scope === 'OwnTurn' ? 'OpponentsTurns' : null;
  return next ? stops.map(item => item.phase === phase ? { phase, scope: next } : item) : stops.filter(item => item.phase !== phase);
}
