import { changeDraft } from "./inventory";
import { advanceReading, revealLinearContinuations } from "./reading";
import {
  choose,
  confirmLoadout,
  continueReading,
  restart,
} from "./transitions";
import type { GameState, ItemId } from "./types";

export type Action =
  | { type: "continue" }
  | { type: "advance" }
  | { type: "choose"; choiceId: string }
  | { type: "draft"; itemId: ItemId; delta: number }
  | { type: "confirmLoadout" }
  | { type: "newGame" };

export function reduce(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "continue":
      return continueReading(state);
    case "advance":
      return advanceReading(state);
    case "choose":
      return revealLinearContinuations(choose(state, action.choiceId));
    case "draft":
      if (state.equipmentConfirmed) {
        return state;
      }
      return {
        ...state,
        draftLoadout: changeDraft(state.draftLoadout, action.itemId, action.delta),
      };
    case "confirmLoadout":
      return revealLinearContinuations(confirmLoadout(state));
    case "newGame":
      return revealLinearContinuations(restart());
    default:
      return state;
  }
}
