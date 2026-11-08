import {
  aidDerenWithCloth,
  healA1a,
  resolveA1aRound,
  selectA1aTarget,
} from "./encounter";
import { changeDraft } from "./inventory";
import { advanceReading, revealLinearContinuations } from "./reading";
import {
  choose,
  confirmLoadout,
  continueReading,
  restart,
} from "./transitions";
import type { A1aGuardId, GameState, ItemId } from "./types";

export type Action =
  | { type: "continue" }
  | { type: "advance" }
  | { type: "choose"; choiceId: string; random?: () => number }
  | { type: "draft"; itemId: ItemId; delta: number }
  | { type: "confirmLoadout" }
  | { type: "newGame" }
  | { type: "encounterSelect"; guardId: A1aGuardId }
  | { type: "encounterResolve"; random?: () => number }
  | { type: "encounterHeal"; itemId: "herbal_kit" | "trail_food"; target: "kalian" | "deren" }
  | { type: "encounterCloth" };

export function reduce(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "continue":
      return continueReading(state);
    case "advance":
      return advanceReading(state);
    case "choose":
      return revealLinearContinuations(
        choose(state, action.choiceId, action.random),
      );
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
    case "encounterSelect":
      return selectA1aTarget(state, action.guardId);
    case "encounterResolve":
      return resolveA1aRound(state, action.random);
    case "encounterHeal":
      return healA1a(state, action.itemId, action.target);
    case "encounterCloth":
      return aidDerenWithCloth(state);
    default:
      return state;
  }
}
