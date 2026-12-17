import type {
  GameAction,
  GameObject,
  GameState,
  LegalActionsResult,
  ObjectId,
  PlayerId,
} from "../engine/types";

/**
 * Pure viewmodel helpers — the Svelte port's counterpart to
 * `client/src/viewmodel/`. They take engine state + legal actions and return
 * exactly what the display layer renders; no game rules live here (the
 * engine stays the single authority, per CLAUDE.md).
 */

export interface ZoneRow {
  objects: GameObject[];
}

function byId(state: GameState, ids: ObjectId[]): GameObject[] {
  return ids
    .map((id) => state.objects[String(id)])
    .filter((o): o is GameObject => Boolean(o));
}

/** Battlefield split for `viewer`, in stable display order. */
export function battlefieldFor(state: GameState, viewer: PlayerId) {
  const all = byId(state, state.battlefield);
  const mine = all.filter((o) => o.controller === viewer);
  const theirs = all.filter((o) => o.controller !== viewer);
  const split = (objs: GameObject[]) => ({
    creatures: objs.filter((o) => o.card_types.core_types.includes("Creature")),
    lands: objs.filter((o) => o.card_types.core_types.includes("Land")),
    other: objs.filter(
      (o) =>
        !o.card_types.core_types.includes("Creature") &&
        !o.card_types.core_types.includes("Land"),
    ),
  });
  return { mine: split(mine), theirs: split(theirs) };
}

/** Hand rows for `viewer`; only the viewer's own hand may show faces. */
export function handFor(state: GameState, viewer: PlayerId): GameObject[] {
  const p = state.players.find((pl) => pl.id === viewer);
  if (!p) return [];
  return byId(state, p.hand).filter((o) => o.display_visible_to_viewer !== false);
}

/** The action to run when `objectId` is clicked, if the engine offers one. */
export function actionForObject(
  legal: LegalActionsResult | null,
  objectId: ObjectId,
): GameAction | null {
  const list = legal?.legalActionsByObject?.[String(objectId)];
  return list && list.length > 0 ? list[0] : null;
}

export function canPlaySomething(legal: LegalActionsResult | null): boolean {
  return (legal?.actions.length ?? 0) > 0;
}

/** First action of a given type from the legal set. */
export function actionOfType<T extends GameAction["type"]>(
  legal: LegalActionsResult | null,
  type: T,
): (GameAction & { type: T }) | null {
  const found = legal?.actions.find((a) => a.type === type);
  return found ? (found as GameAction & { type: T }) : null;
}

/** Who the current window belongs to, phrased for the HUD. */
export function waitingLabel(state: GameState): string {
  const wf = state.waiting_for;
  const name = (pid: PlayerId) => (pid === 0 ? "you" : "opponent");
  switch (wf.type) {
    case "MulliganDecision": {
      const pending = (wf.data as { pending: { player: number }[] }).pending;
      if (pending.length === 2) return "Both players decide mulligans";
      return pending[0] ? `Mulligan decision for ${name(pending[0].player)}` : "Mulligans";
    }
    case "Priority": {
      const pid = (wf.data as { player: number }).player;
      const main =
        state.phase === "PreCombatMain" || state.phase === "PostCombatMain"
          ? " main phase"
          : "";
      return `${name(pid) === "you" ? "Your" : "Opponent's"} priority${main}`;
    }
    case "DeclareAttackers":
      return state.active_player === 0 ? "Declare attackers" : "Opponent declares attackers";
    case "DeclareBlockers": {
      const pid = (wf.data as { player: number }).player;
      return pid === 0 ? "Declare blockers" : "Opponent declares blockers";
    }
    case "GameOver": {
      const winner = (wf.data as { winner: number | null }).winner;
      return winner === null ? "Draw" : winner === 0 ? "You win" : "Opponent wins";
    }
    default:
      return `Waiting: ${wf.type}`;
  }
}

/** Summoning sickness for display (engine owns the real rule). */
export function isSick(obj: GameObject, state: GameState): boolean {
  if (!obj.card_types.core_types.includes("Creature")) return false;
  return (obj.entered_battlefield_turn ?? -1) >= state.turn_number;
}

export function tapState(obj: GameObject): boolean {
  return obj.tapped;
}

export function damageOf(obj: GameObject): number {
  return obj.damage_marked;
}
