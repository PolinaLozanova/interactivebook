import { CONTENT_VERSION, SCENE_BY_ID } from "@/content/scenes";
import { CATALOG_BY_ID, QUEST_BY_ID } from "@/content/items";
import { BALANCE } from "@/content/balance";
import { occupiedSlots } from "./inventory";
import { createInitialState } from "./state";
import { START_SCENE } from "./state";
import { defaultCursor } from "./reading";
import {
  COMPATIBLE_SAVE_VERSIONS,
  SAVE_VERSION,
  type FontScale,
  type GameState,
  type Presentation,
  type SaveFile,
} from "./types";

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

export function defaultPresentation(sceneId = START_SCENE): Presentation {
  return { cursor: defaultCursor(sceneId), fontScale: 100 };
}

function validatePresentation(
  value: unknown,
  fallbackScene: string,
): Presentation {
  const fallback = defaultPresentation(fallbackScene);
  if (!isRecord(value)) return fallback;
  const cursor = isRecord(value.cursor) ? value.cursor : null;
  const sceneId =
    cursor && typeof cursor.sceneId === "string" && SCENE_BY_ID[cursor.sceneId]
      ? cursor.sceneId
      : fallbackScene;
  const blockId =
    cursor && typeof cursor.blockId === "string" ? cursor.blockId : "start";
  const word =
    cursor && typeof cursor.word === "number" && cursor.word >= 0
      ? Math.floor(cursor.word)
      : 0;
  const fontScale: FontScale =
    value.fontScale === 90 || value.fontScale === 118 ? value.fontScale : 100;
  return { cursor: { sceneId, blockId, word }, fontScale };
}

export function serialize(
  state: GameState,
  presentation: Presentation = defaultPresentation(state.sceneId),
): SaveFile {
  return {
    version: SAVE_VERSION,
    contentVersion: CONTENT_VERSION,
    savedAt: new Date().toISOString(),
    state,
    presentation,
  };
}

export function readSave(raw: string | null): GameState | null {
  return parseSave(raw)?.state ?? null;
}

export function parseSave(
  raw: string | null,
): { state: GameState; presentation: Presentation } | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    if (
      typeof parsed.version !== "number" ||
      !(COMPATIBLE_SAVE_VERSIONS as readonly number[]).includes(parsed.version)
    ) {
      return null;
    }
    const state = validateState(parsed.state);
    if (!state) return null;
    return {
      state,
      presentation: validatePresentation(parsed.presentation, state.sceneId),
    };
  } catch {
    return null;
  }
}

export function storageStatus(): "none" | "ready" | "stale" {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return "none";
    return parseSave(raw) ? "ready" : "stale";
  } catch {
    return "none";
  }
}

export function loadFromStorage(): GameState | null {
  return loadSave()?.state ?? null;
}

export function loadSave(): {
  state: GameState;
  presentation: Presentation;
} | null {
  try {
    return parseSave(window.localStorage.getItem(SAVE_KEY));
  } catch {
    return null;
  }
}

export function writeToStorage(
  state: GameState,
  presentation?: Presentation,
): void {
  try {
    window.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify(serialize(state, presentation)),
    );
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
