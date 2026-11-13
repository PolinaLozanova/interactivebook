import {
  advanceA1aRound,
  aidDerenWithCloth,
  beginA1aCombat,
  healA1a,
  resolveA1aRound,
  revealEncounterAftermath,
  rollA1aDeren,
  selectA1aTarget,
} from "./encounter";
import { changeDraft } from "./inventory";
import {
  advanceReading,
  continueAfterHutCare,
  revealLinearContinuations,
} from "./reading";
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
  | { type: "encounterDeren"; random?: () => number }
  | { type: "encounterBegin" }
  | { type: "encounterResolve"; random?: () => number; itemId?: "smoke_vial" }
  | { type: "encounterAdvance" }
  | { type: "encounterReveal" }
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
    case "encounterDeren":
      return rollA1aDeren(state, action.random);
    case "encounterBegin": {
      const begun = beginA1aCombat(state);
      if (
        begun.encounter?.branch === "quiet" &&
        begun.encounter.aftermathRevealed
      ) {
        return continueAfterHutCare(begun);
      }
      return begun;
    }
    case "encounterResolve":
      return resolveA1aRound(state, action.random, action.itemId);
    case "encounterAdvance":
      return advanceA1aRound(state);
    case "encounterReveal": {
      const revealed = revealEncounterAftermath(state);
      if (revealed.encounter?.phase === "victory") {
        return continueAfterHutCare(revealed);
      }
      return revealed;
    }
    case "encounterHeal":
      return continueAfterHutCare(
        healA1a(state, action.itemId, action.target),
      );
    case "encounterCloth":
      return continueAfterHutCare(aidDerenWithCloth(state));
    default:
      return state;
  }
}
