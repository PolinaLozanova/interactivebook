import { reduce } from "./game";
import { revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";
import type { GameState } from "./types";

export const PROLOGUE_SCENES = ["prologue", "prologue_spar_told", "prologue_strap", "prologue_rider", "prologue_ask_brenor", "prologue_clasp", "prologue_clasp_held",
  "prologue_apron", "prologue_apron_ask", "prologue_apron_fight", "prologue_apron_won", "prologue_apron_after", "prologue_apron_lock", "prologue_news", "prologue_equipment"];

/** Dice for a duel: Kalian throws first, then the other. */
export function throws(...dice: number[]): () => number {
  let at = 0;
  return () => (dice[at++ % dice.length]! - 0.5) / 6;
}

/** Fights a short fight out; Kalian hits every time, or is hit every time. */
export function fightShort(state: GameState, win = true): GameState {
  let next = state;
  for (let round = 0; next.encounter?.phase === "combat" && round < 20; round += 1) {
    next = reduce(next, { type: "encounterResolve", random: win ? throws(6, 1) : throws(1, 6) });
    if (next.encounter?.phase === "combat") next = reduce(next, { type: "encounterAdvance" });
  }
  return reduce(next, { type: "encounterReveal" });
}

/** Reads to the page where the rider's bundle is open. */
export function readToTheGate(): GameState {
  return reduce(revealLinearContinuations(createInitialState()), { type: "choose", choiceId: "spar_tell" });
}

/** Reads from the first page to the storehouse. The clasp falls only when asked to. */
export function readPrologue({ ask = "ask_brenor", drop = false, win = true, apron = "apron_ask" } = {}): GameState {
  const asked = reduce(readToTheGate(), { type: "choose", choiceId: ask });
  const bench = reduce(asked, { type: "storyCheck", sceneId: "prologue_clasp", random: () => drop ? 0.01 : 0.99 });
  return fightShort(reduce(bench, { type: "choose", choiceId: apron }), win);
}

/** Lets the guard at the kilns and the cough on the river pass, as every roll that comes up well. */
export function rollOn(state: GameState): GameState {
  if (["a3b_fight", "b1a_fight", "c3a_fight"].includes(state.sceneId)) return fightShort(state, false);
  return ["kilns_guard", "boat_last_night"].includes(state.sceneId)
    ? reduce(state, { type: "storyCheck", sceneId: state.sceneId, random: () => 0.99 })
    : ["b2b_ride", "c2c_stuck"].includes(state.sceneId)
      ? reduce(state, { type: "storyCheck", sceneId: state.sceneId, random: () => 0 })
      : state;
}
