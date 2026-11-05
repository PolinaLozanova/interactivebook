import { SCENE_BY_ID } from "@/content/scenes";
import { CATALOG_BY_ID, QUEST_BY_ID } from "@/content/items";
import { BALANCE } from "@/content/balance";
import { occupiedSlots } from "./inventory";
import { createInitialState } from "./state";
import { SAVE_VERSION, type GameState, type SaveFile } from "./types";

export const SAVE_KEY = "interactivebook.save.v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function validateState(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const sceneId = value.sceneId;
  if (typeof sceneId !== "string" || !SCENE_BY_ID[sceneId]) return null;
  const selectedRoute = value.selectedRoute;
  if (
    selectedRoute !== null &&
    selectedRoute !== "a" &&
    selectedRoute !== "b" &&
    selectedRoute !== "c"
  ) {
    return null;
  }
  if (!isStringArray(value.visited) || !isStringArray(value.appliedEnter)) {
    return null;
  }
  if (!isStringArray(value.questItems) || !isStringArray(value.flags)) {
    return null;
  }
  if (!value.questItems.every((id) => QUEST_BY_ID[id])) return null;
  if (!isRecord(value.inventory) || !isRecord(value.draftLoadout)) return null;
  const inventory: Record<string, number> = {};
  for (const [id, qty] of Object.entries(value.inventory)) {
    if (!CATALOG_BY_ID[id] || typeof qty !== "number" || qty < 0 || !Number.isInteger(qty)) {
      return null;
    }
    inventory[id] = qty;
  }
  const draftLoadout: Record<string, number> = {};
  for (const [id, qty] of Object.entries(value.draftLoadout)) {
    if (!CATALOG_BY_ID[id] || typeof qty !== "number" || qty < 0 || !Number.isInteger(qty)) {
      return null;
    }
    draftLoadout[id] = qty;
  }
  if (occupiedSlots(inventory) > BALANCE.backpackSlots) return null;
  if (typeof value.health !== "number" || typeof value.maxHealth !== "number") {
    return null;
  }
  if (!Array.isArray(value.decisions)) return null;

  const base = createInitialState();
  return {
    ...base,
    sceneId,
    selectedRoute,
    visited: value.visited,
    appliedEnter: value.appliedEnter,
    decisions: value.decisions.filter(
      (item): item is { sceneId: string; choiceId: string } =>
        isRecord(item) &&
        typeof item.sceneId === "string" &&
        typeof item.choiceId === "string",
    ),
    health: value.health,
    maxHealth: value.maxHealth,
    combatSkill: Number(value.combatSkill) || base.combatSkill,
    willpower: Number(value.willpower) || base.willpower,
    corruption: Number(value.corruption) || 0,
    maxCorruption: Number(value.maxCorruption) || base.maxCorruption,
    inventory,
    draftLoadout,
    equipmentConfirmed: Boolean(value.equipmentConfirmed),
    questItems: value.questItems,
    flags: value.flags,
    foodUsedThisTravel: Boolean(value.foodUsedThisTravel),
    unwrittenChoice:
      isRecord(value.unwrittenChoice) &&
      typeof value.unwrittenChoice.id === "string" &&
      typeof value.unwrittenChoice.label === "string"
        ? {
            id: value.unwrittenChoice.id,
            label: value.unwrittenChoice.label,
          }
        : null,
  };
}

export function serialize(state: GameState): SaveFile {
  return {
    version: SAVE_VERSION,
    savedAt: new Date().toISOString(),
    state,
  };
}

export function readSave(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== SAVE_VERSION) return null;
    return validateState(parsed.state);
  } catch {
    return null;
  }
}

export function loadFromStorage(): GameState | null {
  try {
    return readSave(window.localStorage.getItem(SAVE_KEY));
  } catch {
    return null;
  }
}

export function writeToStorage(state: GameState): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(serialize(state)));
  } catch {
    /* private mode */
  }
}

export function clearStorage(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}
