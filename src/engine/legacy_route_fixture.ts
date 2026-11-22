import { SCENE_BY_ID } from "@/content/scenes";
import { applyEffects } from "./effects";
import { revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";

type LegacyChoice = "choose_a" | "choose_b" | "choose_c";

const ROUTES = {
  choose_a: { route: "a", flag: "asked_where" },
  choose_b: { route: "b", flag: "asked_who" },
  choose_c: { route: "c", flag: "asked_entry" },
} as const;

/** State saved immediately after choosing a route in the previous prologue. */
export function legacyRouteFixture(choice: LegacyChoice) {
  const { route, flag } = ROUTES[choice];
  const sceneId = `${route}_briefing`;
  const state = applyEffects(createInitialState(), SCENE_BY_ID[sceneId]?.enterEffects ?? []);
  return revealLinearContinuations({
    ...state,
    sceneId,
    selectedRoute: route,
    visited: [...state.visited, sceneId],
    appliedEnter: [...state.appliedEnter, sceneId],
    decisions: [{ sceneId: "prologue", choiceId: choice }],
    questItems: [...state.questItems, "brenor_clasp"],
    flags: [...state.flags, flag],
  });
}
