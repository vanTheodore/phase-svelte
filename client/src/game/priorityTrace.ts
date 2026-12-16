/** Opt-in local diagnostics. No gameplay decision depends on this observer. */
export function priorityTrace(stage: string, details: unknown): void {
  if (typeof window === 'undefined') return;
  const observer = (window as Window & { __phasePriorityTrace?: (stage: string, details: unknown) => void }).__phasePriorityTrace;
  if (!observer) return;
  try { observer(stage, details); } catch { /* A diagnostic must never interrupt the game. */ }
}
