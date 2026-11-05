import { SCENE_BY_ID, DEPART_BY_ROUTE } from "@/content/scenes";
import { canConfirmLoadout } from "./inventory";
import { applyEffects } from "./effects";
import { createInitialState } from "./state";
import type { GameState, SceneId } from "./types";

function enterScene(state: GameState, sceneId: SceneId): GameState {
  const scene = SCENE_BY_ID[sceneId];
  if (!scene) return state;
  const visited = state.visited.includes(sceneId)
    ? state.visited
    : [...state.visited, sceneId];
  let next: GameState = { ...state, sceneId, visited, unwrittenChoice: null };
  if (scene.enterEffects && !state.appliedEnter.includes(sceneId)) {
    next = applyEffects(next, scene.enterEffects);
    next = { ...next, appliedEnter: [...next.appliedEnter, sceneId] };
  }
  return next;
}

export function continueReading(state: GameState): GameState {
  const scene = SCENE_BY_ID[state.sceneId];
  if (!scene?.continueTo) return state;
  return enterScene(state, scene.continueTo);
}

export function choose(state: GameState, choiceId: string): GameState {
  const scene = SCENE_BY_ID[state.sceneId];
  const choice = scene?.choices?.find((item) => item.id === choiceId);
  if (!choice) return state;
  if (state.decisions.some((entry) => entry.sceneId === scene?.id)) return state;

  const decisions = [
    ...state.decisions,
    { sceneId: state.sceneId, choiceId },
  ];
  let next: GameState = { ...state, decisions };
  if (choice.effects) next = applyEffects(next, choice.effects);

  if (choice.unwritten) {
    return {
      ...next,
      sceneId: "continuation_unwritten",
      visited: next.visited.includes("continuation_unwritten")
        ? next.visited
        : [...next.visited, "continuation_unwritten"],
      unwrittenChoice: { id: choice.id, label: choice.label },
    };
  }

  if (!choice.to) return next;
  return enterScene(next, choice.to);
}

export function confirmLoadout(state: GameState): GameState {
  if (state.equipmentConfirmed) return state;
  if (state.sceneId !== "fortress_equipment") return state;
  if (!state.selectedRoute) return state;
  if (!canConfirmLoadout(state.draftLoadout)) return state;
  const depart = DEPART_BY_ROUTE[state.selectedRoute];
  return enterScene(
    {
      ...state,
      inventory: { ...state.draftLoadout },
      equipmentConfirmed: true,
      draftLoadout: {},
    },
    depart,
  );
}

export function restart(): GameState {
  return createInitialState();
}
