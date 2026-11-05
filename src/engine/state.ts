import { BALANCE } from "@/content/balance";
import type { GameState } from "./types";

export const START_SCENE = "ch1_yard";

export function createInitialState(): GameState {
  return {
    sceneId: START_SCENE,
    selectedRoute: null,
    visited: [START_SCENE],
    appliedEnter: [START_SCENE],
    decisions: [],
    health: BALANCE.startingHealth,
    maxHealth: BALANCE.maxHealth,
    combatSkill: BALANCE.combatSkill,
    willpower: BALANCE.willpower,
    corruption: BALANCE.corruption,
    maxCorruption: BALANCE.maxCorruption,
    inventory: {},
    draftLoadout: {},
    equipmentConfirmed: false,
    questItems: ["brenor_clasp"],
    flags: [],
    foodUsedThisTravel: false,
    unwrittenChoice: null,
  };
}
