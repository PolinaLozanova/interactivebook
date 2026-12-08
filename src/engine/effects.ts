import {
  CONFISCATED_QUEST_IDS,
  GEAR_CONFISCATED_FLAG,
} from "@/content/items";
import type { Effect, GameState, ItemId, QuestItemId } from "./types";

export function applyEffects(state: GameState, effects: Effect[]): GameState {
  let next = state;
  for (const effect of effects) {
    next = applyOne(next, effect);
  }
  return next;
}

function applyOne(state: GameState, effect: Effect): GameState {
  switch (effect.type) {
    case "setRoute":
      return { ...state, selectedRoute: effect.route };
    case "addQuestItem":
      if (state.questItems.includes(effect.itemId)) return state;
      return { ...state, questItems: [...state.questItems, effect.itemId] };
    case "removeQuestItem":
      return {
        ...state,
        questItems: state.questItems.filter((id) => id !== effect.itemId),
      };
    case "setFlag":
      if (state.flags.includes(effect.flag)) return state;
      return { ...state, flags: [...state.flags, effect.flag] };
    case "setHealth":
      return {
        ...state,
        health: Math.max(0, Math.min(state.maxHealth, effect.health)),
      };
    case "heal":
      return {
        ...state,
        health: Math.min(state.maxHealth, state.health + effect.amount),
      };
    case "addItem": {
      const current = state.inventory[effect.itemId] ?? 0;
      return {
        ...state,
        inventory: {
          ...state.inventory,
          [effect.itemId]: current + effect.qty,
        },
      };
    }
    case "confiscateGear":
      return confiscateGear(state);
    case "restoreGear": {
      if (!state.flags.includes(GEAR_CONFISCATED_FLAG)) return state;
      return {
        ...state,
        inventory: { ...state.inventory, ...state.confiscatedInventory },
        confiscatedInventory: {},
        questItems: uniqueQuest([...state.questItems, ...state.confiscatedQuestItems]),
        confiscatedQuestItems: [],
        flags: state.flags.filter((flag) => flag !== GEAR_CONFISCATED_FLAG),
      };
    }
    default:
      return state;
  }
}

export function confiscateGear(state: GameState): GameState {
  if (state.flags.includes(GEAR_CONFISCATED_FLAG)) return state;
  const takenPack: Record<ItemId, number> = {};
  for (const [id, qty] of Object.entries(state.inventory)) {
    if (qty > 0) takenPack[id] = qty;
  }
  const papers = state.questItems.filter((id) =>
    (CONFISCATED_QUEST_IDS as readonly string[]).includes(id),
  );
  return {
    ...state,
    inventory: {},
    confiscatedInventory: { ...state.confiscatedInventory, ...takenPack },
    questItems: state.questItems.filter((id) => !papers.includes(id)),
    confiscatedQuestItems: uniqueQuest([
      ...state.confiscatedQuestItems,
      ...papers,
    ]),
    flags: [...state.flags, GEAR_CONFISCATED_FLAG],
  };
}

function uniqueQuest(ids: QuestItemId[]): QuestItemId[] {
  return [...new Set(ids)];
}
