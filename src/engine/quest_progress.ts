import { resolveParagraphs } from "@/content/finale";
import { SCENE_BY_ID } from "@/content/scenes";
import { applyEffects } from "./effects";
import type { Effect, GameState } from "./types";

/** Where Kalian first holds Brenor's clasp: a paragraph of the scene at the gate. */
export const BRENOR_CLASP_PARAGRAPH = 8;
/** Everything read before the rider opens his bundle. */
const BEFORE_THE_CLASP: ReadonlySet<string> = new Set([
  "prologue", "prologue_spar", "prologue_spar_won", "prologue_spar_lost", "prologue_spar_told", "prologue_strap", "prologue_rider",
]);

const PROLOGUE_EQUIPMENT = "prologue_equipment";
/** The infirmary, once the clasp has changed hands. */
const PROLOGUE_NEWS = "prologue_news";
const PROLOGUE_NEWS_MILESTONES: ReadonlyArray<{ paragraph: number; effect: Effect }> = [
  { paragraph: 14, effect: { type: "setFlag", flag: "orven_named" } },
  { paragraph: 19, effect: { type: "setFlag", flag: "brenor_seen_bound" } },
  { paragraph: 20, effect: { type: "addQuestItem", itemId: "fortress_map" } },
  { paragraph: 23, effect: { type: "setFlag", flag: "knows_third_arch" } },
  { paragraph: 66, effect: { type: "addQuestItem", itemId: "cooperation_order" } },
];

const SCENE_ITEM_MILESTONES: ReadonlyArray<{ sceneId: string; effects: Effect[] }> = [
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

const SEAL_SKETCH_PARAGRAPH = 12;
const COURIER_REPORT_PARAGRAPH = 1;
/** Kalian folds the sheet and puts it away. */
const FATHER_ORDER_PARAGRAPH = 5;
const ARMORY_GEAR_RECOVERY_PARAGRAPH = 3;

const CELLAR_AMBUSH_MILESTONES: ReadonlyArray<{ paragraph: number; effects: Effect[] }> = [
  { paragraph: 8, effects: [{ type: "setFlag", flag: "kiln_lead" }] },
  {
    paragraph: 30,
    effects: [
      { type: "setFlag", flag: "taren_dead" },
      { type: "setFlag", flag: "merik_dead" },
    ],
  },
  { paragraph: 35, effects: [{ type: "setFlag", flag: "orven_alerted_to_fugitive" }] },
];

export function shouldHaveBrenorClasp(
  state: GameState,
  cursor?: { sceneId: string; blockId: string },
): boolean {
  if (state.questItems.includes("brenor_clasp")) return true;
  if (state.selectedRoute) return true;
  if (state.visited.some((id) => !BEFORE_THE_CLASP.has(id) && id !== PROLOGUE_EQUIPMENT)) return true;
  if (cursor?.sceneId === PROLOGUE_EQUIPMENT && state.visited.includes(PROLOGUE_EQUIPMENT)) return true;
  if (!cursor || cursor.sceneId !== "prologue_rider") return false;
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
  const armoryEscapeId = next.visited.includes("c3b_escape") ? "c3b_escape" : "c2b_escape";
  const armoryEscape = next.visited.indexOf(armoryEscapeId);
  if (armoryEscape >= 0 && (next.sceneId === armoryEscapeId || next.sceneId === "kilns" || next.sceneId === "kilns_guard") &&
    (reached > armoryEscape || (reached === armoryEscape &&
      Number(/^p:(\d+)$/.exec(cursor.blockId)?.[1] ?? -1) >= ARMORY_GEAR_RECOVERY_PARAGRAPH))) {
    next = applyEffects(next, [{ type: "restoreGear" }]);
  }
  const paragraph = cursor.sceneId === PROLOGUE_NEWS
    ? /^p:(\d+)$/.exec(cursor.blockId)?.[1]
    : undefined;
  const prologueProgress = cursor.sceneId === PROLOGUE_EQUIPMENT && reached >= 0
    ? Number.POSITIVE_INFINITY
    : Number(paragraph ?? -1);
  for (const milestone of PROLOGUE_NEWS_MILESTONES) {
    if (prologueProgress >= milestone.paragraph) {
      next = applyEffects(next, [milestone.effect]);
    }
  }
  const cellarEscape = next.visited.indexOf("c1c_escape");
  if (cellarEscape >= 0 && reached >= cellarEscape) {
    const progress = reached > cellarEscape
      ? Number.POSITIVE_INFINITY
      : Number(/^p:(\d+)$/.exec(cursor.blockId)?.[1] ?? -1);
    for (const { paragraph, effects } of CELLAR_AMBUSH_MILESTONES) {
      if (progress >= paragraph) next = applyEffects(next, effects);
    }
  }
  // The page is built from what happened, so the place where he picks the ring up moves.
  const ringAt = resolveParagraphs(SCENE_BY_ID.finale_end!, next).findIndex((text) => text.includes("По-малък е, отколкото го помниш"));
  for (const [sceneId, paragraph, itemId] of [
    ["finale_end", ringAt, "radmir_ring"],
    ["c2a", SEAL_SKETCH_PARAGRAPH, "seal_sketch"],
    ["c2a_horse", COURIER_REPORT_PARAGRAPH, "post_courier_report"],
    ["seat_record_scene", FATHER_ORDER_PARAGRAPH, "father_order"],
  ] as const) {
    const sceneIndex = next.visited.indexOf(sceneId);
    if (sceneIndex < 0 || reached < sceneIndex) continue;
    const progress = reached > sceneIndex || cursor.blockId === "choices"
      ? Number.POSITIVE_INFINITY
      : Number(/^p:(\d+)$/.exec(cursor.blockId)?.[1] ?? -1);
    if (progress >= paragraph) next = applyEffects(next, [{ type: "addQuestItem", itemId }]);
  }
  for (const { sceneId, effects } of SCENE_ITEM_MILESTONES) {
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
