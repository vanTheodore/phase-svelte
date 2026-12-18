import type { ObjectId, StackEntry, StackEntryDisplay } from "../../adapter/types.ts";
import { objectAnchorSelector } from "../../utils/objectAnchorSelector.ts";

/** One engine-published target, connected to the displayed stack representative. */
export interface StackArcDatum {
  key: string;
  stackEntryId: ObjectId;
  sourceSelector: string;
  targetSelector: string;
}

export function stackArcData(
  stack: readonly StackEntry[],
  detailsByEntry: Record<string, StackEntryDisplay>,
  representatives: ReadonlyMap<ObjectId, ObjectId>,
): StackArcDatum[] {
  const result: StackArcDatum[] = [];
  for (const entry of stack) {
    const targets = detailsByEntry[String(entry.id)]?.targets ?? [];
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i].target;
      const representative = "Object" in target ? representatives.get(target.Object) : undefined;
      const targetSelector = "Object" in target
        ? representative != null ? `[data-stack-entry="${representative}"]` : objectAnchorSelector(target.Object)
        : `[data-player-hud="${target.Player}"]`;
      result.push({ key: `${entry.id}-${i}`, stackEntryId: entry.id, sourceSelector: `[data-stack-entry="${entry.id}"]`, targetSelector });
    }
  }
  return result;
}
