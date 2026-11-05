import { changeDraft } from "./inventory";
import { revealLinearContinuations } from "./reading";
import {
  choose,
  confirmLoadout,
  continueReading,
  restart,
} from "./transitions";
import type { GameState, ItemId } from "./types";

export type Action =
  | { type: "continue" }
  | { type: "choose"; choiceId: string }
  | { type: "draft"; itemId: ItemId; delta: number }
  | { type: "confirmLoadout" }
  | { type: "newGame" };

export function reduce(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "continue":
      return continueReading(state);
    case "choose":
      return choose(state, action.choiceId);
    case "draft":
      if (state.equipmentConfirmed) {
        return state;
      }
      return {
        ...state,
        draftLoadout: changeDraft(state.draftLoadout, action.itemId, action.delta),
      };
    case "confirmLoadout":
      return confirmLoadout(state);
    case "newGame":
      return revealLinearContinuations(restart());
    default:
      return state;
  }
}
