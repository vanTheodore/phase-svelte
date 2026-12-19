/** Loop-detection query mapping (port of `game/loopDetectionMode.ts`). */
import type { LoopDetectionMode } from "../formats/types";

/** CR 732.2a combo-detector opt-in from the `loop` URL parameter. */
export function loopDetectionModeFromQuery(value: string | null): LoopDetectionMode {
  switch (value) {
    case "interactive":
      return { type: "Interactive" };
    default:
      return { type: "Off" };
  }
}

export function loopDetectionModeToQuery(mode: LoopDetectionMode): string | null {
  switch (mode.type) {
    case "Off":
      return null;
    case "Interactive":
      return "interactive";
  }
}
