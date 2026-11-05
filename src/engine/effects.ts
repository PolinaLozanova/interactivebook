import type { Effect, GameState } from "./types";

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
    case "setFlag":
      if (state.flags.includes(effect.flag)) return state;
      return { ...state, flags: [...state.flags, effect.flag] };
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
    default:
      return state;
  }
}
