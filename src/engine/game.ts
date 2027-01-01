import type { BossItemId } from "@/content/bosses";
import { isBossId } from "@/content/bosses";
import { isShortFightId } from "@/content/shortFights";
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
import { changeDraft, setDraftQty } from "./inventory";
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
  retreatBoss,
  rollStoryCheck,
  settleBoss,
  settleShortFight,
} from "./transitions";
import { withMeets } from "@/content/meets";
import { withQuestProgress } from "./quest_progress";
import type { A1aGuardId, GameState, ItemId } from "./types";

export type Action =
  | { type: "continue" }
  | { type: "advance" }
  | { type: "choose"; choiceId: string; random?: () => number }
  | { type: "storyCheck"; sceneId: string; random?: () => number }
  | { type: "draft"; itemId: ItemId; delta: number }
  | { type: "setDraft"; itemId: ItemId; qty: number }
  | { type: "confirmLoadout" }
  | { type: "newGame" }
  | { type: "noteFinale" }
  | {
      type: "readingProgress";
      sceneId: string;
      blockId: string;
    }
  | { type: "encounterSelect"; guardId: A1aGuardId }
  | { type: "encounterDeren"; random?: () => number }
  | { type: "encounterBegin" }
  | { type: "encounterResolve"; random?: () => number; itemId?: BossItemId }
  | { type: "encounterAdvance" }
  | { type: "encounterRetreat" }
  | { type: "encounterReveal" }
  | { type: "encounterHeal"; itemId: "herbal_kit"; target: "kalian" | "deren" }
  | { type: "encounterCloth" };

export function reduce(state: GameState, action: Action): GameState {
  const next = withMeets(reduceAction(state, action));
  const previous = state.encounter;
  if (
    action.type !== "newGame" &&
    previous?.aftermathRevealed &&
    previous.id !== next.encounter?.id
  ) {
    return { ...next, pastEncounters: [...(state.pastEncounters ?? []), previous] };
  }
  return next;
}

function reduceAction(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "continue":
      return continueReading(state);
    case "advance":
      return advanceReading(state);
    case "choose":
      return revealLinearContinuations(
        choose(state, action.choiceId, action.random),
      );
    case "storyCheck": {
      const rolled = rollStoryCheck(state, action.sceneId, action.random);
      return rolled === state ? state : revealLinearContinuations(rolled);
    }
    case "draft":
      if (state.equipmentConfirmed) {
        return state;
      }
      return {
        ...state,
        draftLoadout: changeDraft(state.draftLoadout, action.itemId, action.delta),
      };
    case "setDraft":
      if (state.equipmentConfirmed) {
        return state;
      }
      return {
        ...state,
        draftLoadout: setDraftQty(state.draftLoadout, action.itemId, action.qty),
      };
    case "confirmLoadout":
      return revealLinearContinuations(confirmLoadout(state));
    case "newGame":
      return revealLinearContinuations(restart());
    case "noteFinale":
      return state.finaleNoted ? state : { ...state, finaleNoted: true };
    case "readingProgress":
      return withQuestProgress(state, {
        sceneId: action.sceneId,
        blockId: action.blockId,
      });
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
    case "encounterRetreat":
      return revealLinearContinuations(retreatBoss(state));
    case "encounterReveal": {
      const revealed = revealEncounterAftermath(state);
      if (isBossId(revealed.encounter?.id)) {
        return revealLinearContinuations(settleBoss(revealed));
      }
      if (isShortFightId(revealed.encounter?.id)) {
        return revealLinearContinuations(settleShortFight(revealed));
      }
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
