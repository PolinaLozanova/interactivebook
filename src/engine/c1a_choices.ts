import { SCENE_BY_ID } from "@/content/scenes";
import type { Choice, GameState, SceneId } from "./types";
import { qtyOf } from "./inventory";

const SWORD_WITHOUT_TRAP = "Ще задържиш преследвачите с меча.";

/** Always show both drain options; swap the sword wording when no trap is packed. */
export function choicesForScene(
  state: GameState,
  sceneId: SceneId,
): Choice[] {
  const scene = SCENE_BY_ID[sceneId];
  const choices = scene?.choices ?? [];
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
