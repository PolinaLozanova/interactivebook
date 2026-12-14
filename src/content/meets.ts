import { SCENE_BY_ID } from "@/content/scenes";
import { CAST_KEYS, rememberMet, type CastKey } from "@/content/cast";
import type { GameState } from "@/engine/types";

function isCastKey(value: string): value is CastKey {
  return (CAST_KEYS as readonly string[]).includes(value);
}

/** Who is actually on stage in this scene, for this route. */
export function meetsOnScene(sceneId: string, state: { visited: string[] }): CastKey[] {
  const listed = (SCENE_BY_ID[sceneId]?.meets ?? []).filter(isCastKey);
  if (sceneId === "kilns" && !state.visited.includes("c2b_escape") && !listed.includes("orven")) {
    return [...listed, "orven"];
  }
  return listed;
}

export function withMeets(state: GameState): GameState {
  const keys = new Set(state.met ?? []);
  let added = false;
  for (const sceneId of state.visited) {
    for (const key of meetsOnScene(sceneId, state)) {
      if (keys.has(key)) continue;
      keys.add(key);
      added = true;
    }
  }
  if (!added) return state.met ? state : { ...state, met: [] };
  const met = [...keys];
  rememberMet(met);
  return { ...state, met };
}
