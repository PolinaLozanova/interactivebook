import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import type { Choice, GameState, SceneId } from "./types";
import { qtyOf } from "./inventory";

function holds(state: GameState, flag: string): boolean {
  return state.flags.includes(flag) ||
    (flag === "seal_sketch" && state.questItems.includes("seal_sketch"));
}

export function choiceVisible(state: GameState, choice: Choice): boolean {
  // Keep the original, already-committed camp choice visible in older saves.
  // Otherwise the identical companion option would replace it when rereading.
  if (choice.id === "path_camp" || choice.id === "path_camp_deren") {
    const committed = state.decisions.find((entry) => entry.sceneId === "path_pace");
    if (committed?.choiceId === "path_camp" || committed?.choiceId === "path_camp_deren") {
      return committed.choiceId === choice.id;
    }
  }
  if (choice.requiresFlags?.some((flag) => !holds(state, flag))) return false;
  if (choice.requiresAnyFlags?.length &&
    !choice.requiresAnyFlags.some((flag) => holds(state, flag))) {
    return false;
  }
  if (choice.absentFlags?.some((flag) => state.flags.includes(flag))) return false;
  if (choice.requiresAnyVisited?.length &&
    !choice.requiresAnyVisited.some((id) => state.visited.includes(id))) {
    return false;
  }
  return true;
}

const SWORD_WITHOUT_TRAP = "Ще задържиш преследвачите с меча.";

/** Always show both drain options; swap the sword wording when no trap is packed. */
export function choicesForScene(
  state: GameState,
  sceneId: SceneId,
): Choice[] {
  if (sceneId === "pack_full" && state.pendingGain) {
    const drops: Choice[] = CATALOG.filter((item) => qtyOf(state.inventory, item.id) > 0).map(
      (item) => ({
        id: `pack_drop_${item.id}`,
        label: `Ще оставиш ${item.name.charAt(0).toLowerCase()}${item.name.slice(1)}.`,
      }),
    );
    drops.push({ id: "pack_skip_find", label: "Ще подминеш находката." });
    return drops;
  }
  const scene = SCENE_BY_ID[sceneId];
  const choices = (scene?.choices ?? []).filter((choice) => choiceVisible(state, choice));
  if (sceneId !== "c1a") return choices;
  if (qtyOf(state.inventory, "leg_trap") >= 1) return choices;
  return choices.map((choice) =>
    choice.id === "c1a_sword"
      ? {
          ...choice,
          label: SWORD_WITHOUT_TRAP,
        }
      : choice,
  );
}
