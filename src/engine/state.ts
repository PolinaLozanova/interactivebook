import { BALANCE } from "@/content/balance";
import { START_SCENE_ID } from "@/content/scenes";
import type { GameState } from "./types";

export const START_SCENE = START_SCENE_ID;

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
    confiscatedInventory: {},
    draftLoadout: {},
    equipmentConfirmed: false,
    questItems: [],
    confiscatedQuestItems: [],
    flags: [],
    foodUsedThisTravel: false,
    unwrittenChoice: null,
    pendingGain: null,
    encounter: null,
    met: [],
    finaleNoted: false,
  };
}
