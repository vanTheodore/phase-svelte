/**
 * Headless end-to-end simulation of the demo engine: keeps mulligans, plays
 * lands, casts creatures, attacks, blocks, and runs until someone wins.
 * Run: npx esbuild scripts/simulate.ts --bundle --format=esm --platform=node \
 *        --outfile=node_modules/.cache/simulate.mjs && node node_modules/.cache/simulate.mjs
 */
import { DemoEngine } from "../src/lib/engine/demo-engine";
import type { GameAction, GameState } from "../src/lib/engine/types";

function humanChoice(actions: GameAction[], state: GameState): GameAction {
  if (actions.some((a) => a.type === "MulliganDecision")) {
    return actions.find((a) => a.type === "MulliganDecision")!; // Keep is first
  }
  if (actions.some((a) => a.type === "DeclareAttackers")) {
    const withAttacks = (actions.filter((a) => a.type === "DeclareAttackers") as (GameAction & { type: "DeclareAttackers" })[])
      .filter((a) => a.data.attacks.length > 0);
    // Alternate: sometimes decline, so both branches get exercised.
    if (state.turn_number % 3 === 0 && withAttacks.length > 0) {
      return actions.find((a) => a.type === "DeclareAttackers" && a.data.attacks.length === 0) ?? withAttacks[0];
    }
    return withAttacks.length > 0 ? withAttacks[withAttacks.length - 1] : actions[0];
  }
  if (actions.some((a) => a.type === "DeclareBlockers")) {
    const withBlocks = (actions.filter((a) => a.type === "DeclareBlockers") as (GameAction & { type: "DeclareBlockers" })[])
      .filter((a) => a.data.assignments.length > 0);
    return withBlocks.length > 0 ? withBlocks[0] : actions[0];
  }
  const playLand = actions.find((a) => a.type === "PlayLand");
  if (playLand) return playLand;
  const cast = actions.find((a) => a.type === "CastSpell");
  if (cast) return cast;
  const pass = actions.find((a) => a.type === "PassPriority");
  if (pass) return pass;
  return actions[0];
}

async function main() {
  const eng = new DemoEngine();
  await eng.initialize();
  await eng.initializeGame();

  const seenPhases = new Set<string>();
  let steps = 0;
  let maxTurn = 0;

  while (steps++ < 50_000) {
    const snap = await eng.getSnapshot();
    const wf = snap.state.waiting_for;
    maxTurn = Math.max(maxTurn, snap.state.turn_number);
    seenPhases.add(snap.state.phase);

    if (wf.type === "GameOver") {
      const winner = (wf.data as { winner: number | null }).winner;
      const [p0, p1] = snap.state.players;
      console.log(
        `OK game over in ${steps} steps: winner=${winner} ` +
          `(life ${p0.life} vs ${p1.life}, turn ${snap.state.turn_number})`,
      );
      console.log(`phases seen: ${[...seenPhases].join(", ")}`);
      console.log(`log entries: ${eng.getLog().length}`);
      if (p0.life > 0 && p1.life > 0 && winner === null) {
        console.error("FAIL: winner null with both alive");
        process.exit(1);
      }
      if (maxTurn < 3) {
        console.error(`FAIL: game ended too early (turn ${maxTurn})`);
        process.exit(1);
      }
      if (eng.getLog().length < 10) {
        console.error("FAIL: log too short");
        process.exit(1);
      }
      process.exit(0);
    }

    let action: GameAction | null = null;
    let actor = 0;
    if (snap.legalResult.actions.length > 0) {
      action = humanChoice(snap.legalResult.actions, snap.state);
      actor = 0;
    } else {
      action = eng.suggestAiAction();
      actor = 1;
      if (!action) {
        console.error("STUCK at:", JSON.stringify(wf), "turn", snap.state.turn_number);
        process.exit(1);
      }
    }
    await eng.submitAction(action, actor);
  }

  console.error("FAIL: did not terminate within 50k steps");
  process.exit(1);
}

main().catch((e) => {
  console.error("CRASH:", e);
  process.exit(1);
});
