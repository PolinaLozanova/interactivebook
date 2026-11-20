import { applyEffects } from "./effects";
import type { GameState } from "./types";

/** Prologue paragraph where Kalian first holds Brenor's clasp. */
export const BRENOR_CLASP_PARAGRAPH = 12;

export function shouldHaveBrenorClasp(
  state: GameState,
  cursor?: { sceneId: string; blockId: string },
): boolean {
  if (state.questItems.includes("brenor_clasp")) return true;
  if (state.selectedRoute) return true;
  if (state.visited.some((id) => id !== "prologue")) return true;
  if (!cursor || cursor.sceneId !== "prologue") return false;
  if (cursor.blockId === "choices") return true;
  const match = /^p:(\d+)$/.exec(cursor.blockId);
  return Boolean(match && Number(match[1]) >= BRENOR_CLASP_PARAGRAPH);
}

/** Grant quest items the reader has already reached in the text. */
export function withQuestProgress(
  state: GameState,
  cursor?: { sceneId: string; blockId: string },
): GameState {
  if (shouldHaveBrenorClasp(state, cursor)) {
    return applyEffects(state, [
      { type: "addQuestItem", itemId: "brenor_clasp" },
    ]);
  }
  return state;
}
