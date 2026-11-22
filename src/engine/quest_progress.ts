import { applyEffects } from "./effects";
import type { Effect, GameState } from "./types";

/** Prologue paragraph where Kalian first holds Brenor's clasp. */
export const BRENOR_CLASP_PARAGRAPH = 12;

const STOREHOUSE_ITEM_MILESTONES: ReadonlyArray<{ sceneId: string; effects: Effect[] }> = [
  { sceneId: "c1b_tower", effects: [{ type: "addQuestItem", itemId: "kitchen_knife" }] },
  {
    sceneId: "c1b_armory",
    effects: [
      { type: "removeQuestItem", itemId: "kitchen_knife" },
      { type: "addQuestItem", itemId: "armory_keys" },
    ],
  },
  { sceneId: "c1b_escape", effects: [{ type: "removeQuestItem", itemId: "armory_keys" }] },
];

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
  let next = state;
  if (shouldHaveBrenorClasp(next, cursor)) {
    next = applyEffects(next, [
      { type: "addQuestItem", itemId: "brenor_clasp" },
    ]);
  }
  if (!cursor) return next;
  const reached = next.visited.indexOf(cursor.sceneId);
  for (const { sceneId, effects } of STOREHOUSE_ITEM_MILESTONES) {
    const milestone = next.visited.indexOf(sceneId);
    if (milestone === -1 || milestone > reached || next.appliedEnter.includes(sceneId)) {
      continue;
    }
    // Preserve the checkpoint IDs used by saves from before continuous pagination.
    next = applyEffects(next, effects);
    next = { ...next, appliedEnter: [...next.appliedEnter, sceneId] };
  }
  return next;
}
