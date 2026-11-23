import { a1aBranchFromChoice } from "@/content/a1a";
import { a1bBranchFromChoice } from "@/content/a1b";
import { a1cBranchFromChoice } from "@/content/a1c";
import { a2aRescueFromChoice } from "@/content/a2a";
import { a2bFromChoice } from "@/content/a2b";
import { b1aFromChoice } from "@/content/b1a";
import { b1bFromChoice } from "@/content/b1b";
import { b2aFromChoice } from "@/content/b2a";
import { b2bFromChoice } from "@/content/b2b";
import { c1aDrainBranchFromChoice } from "@/content/c1a";
import { SCENE_BY_ID } from "@/content/scenes";
import {
  startA1aEncounter,
  startA1bEncounter,
  startA1cEncounter,
  startA2aRescueEncounter,
  startA2bEncounter,
  applyB2bInnerChoice,
  startB1aEncounter,
  startB1bEncounter,
  startB2aEncounter,
  startB2bEncounter,
  startC1aDrainEncounter,
  startC1cEncounter,
} from "./encounter";
import { canConfirmLoadout, qtyOf, removeItem } from "./inventory";
import { applyEffects } from "./effects";
import { rollDie } from "./combat";
import { withQuestProgress } from "./quest_progress";
import { createInitialState } from "./state";
import type { GameState, SceneId } from "./types";

function enterScene(state: GameState, sceneId: SceneId): GameState {
  const scene = SCENE_BY_ID[sceneId];
  if (!scene) return state;
  const visited = state.visited.includes(sceneId)
    ? state.visited
    : [...state.visited, sceneId];
  let next: GameState = { ...state, sceneId, visited, unwrittenChoice: null };
  if (scene.enterEffects && !state.appliedEnter.includes(sceneId)) {
    next = applyEffects(next, scene.enterEffects);
    next = { ...next, appliedEnter: [...next.appliedEnter, sceneId] };
  }
  return next;
}

export function continueReading(state: GameState): GameState {
  const scene = SCENE_BY_ID[state.sceneId];
  if (!scene?.continueTo) return state;
  if (scene.id === "c1c" &&
      (state.encounter?.id !== "c1c" || state.encounter.phase !== "victory" || !state.encounter.aftermathRevealed)) {
    return state;
  }
  return enterScene(state, scene.continueTo);
}

export const STORY_CHECK_CHOICE = "roll_story_check";

export function storyCheckResult(state: GameState, sceneId: SceneId): number | undefined {
  const prefix = `story_roll:${sceneId}:`;
  const result = state.flags.find((flag) => flag.startsWith(prefix));
  return result ? Number(result.slice(prefix.length)) : undefined;
}

export function rollStoryCheck(
  state: GameState,
  sceneId: SceneId,
  random = Math.random,
): GameState {
  const check = SCENE_BY_ID[sceneId]?.check;
  if (!check || state.sceneId !== sceneId || storyCheckResult(state, sceneId)) {
    return state;
  }
  const die = rollDie(random);
  const passed = die >= 4;
  const health = Math.max(0, state.health - (passed ? 0 : (check.damage ?? 0)));
  const destination = passed ? check.onPass : health === 0 && check.onDefeat
    ? check.onDefeat
    : check.onFail;
  return enterScene({
    ...state,
    health,
    flags: [...state.flags, `story_roll:${sceneId}:${die}`],
  }, destination);
}

export function choose(
  state: GameState,
  choiceId: string,
  random = Math.random,
): GameState {
  void random;
  const scene = SCENE_BY_ID[state.sceneId];
  if (scene?.kind === "equipment" && !state.equipmentConfirmed) return state;
  const choice = scene?.choices?.find((item) => item.id === choiceId);
  if (!choice) return state;
  if (choice.unwritten) return state;
  if (state.decisions.some((entry) => entry.sceneId === scene?.id)) return state;
  if (
    choice.requires &&
    qtyOf(state.inventory, choice.requires.itemId) < choice.requires.qty
  ) {
    return state;
  }

  const decisions = [
    ...state.decisions,
    { sceneId: state.sceneId, choiceId },
  ];
  let next: GameState = { ...state, decisions };
  if (choice.requires) {
    const spent = removeItem(
      next.inventory,
      choice.requires.itemId,
      choice.requires.qty,
    );
    if (!spent.ok) return state;
    next = { ...next, inventory: spent.inventory };
  }
  if (choice.effects) next = applyEffects(next, choice.effects);

  if (choice.to) next = enterScene(next, choice.to);
  const a1a = a1aBranchFromChoice(choiceId);
  if (a1a) next = startA1aEncounter(next, a1a);
  const a1b = a1bBranchFromChoice(choiceId);
  if (a1b) next = startA1bEncounter(next, a1b);
  const a1c = a1cBranchFromChoice(choiceId);
  if (a1c) next = startA1cEncounter(next, a1c);
  if (a2aRescueFromChoice(choiceId)) next = startA2aRescueEncounter(next);
  if (a2bFromChoice(choiceId)) next = startA2bEncounter(next);
  if (b1aFromChoice(choiceId)) next = startB1aEncounter(next);
  if (b1bFromChoice(choiceId)) next = startB1bEncounter(next, choiceId);
  if (b2aFromChoice(choiceId)) next = startB2aEncounter(next);
  if (b2bFromChoice(choiceId)) next = startB2bEncounter(next);
  next = applyB2bInnerChoice(next, choiceId);
  const c1aDrain = c1aDrainBranchFromChoice(choiceId);
  if (c1aDrain) next = startC1aDrainEncounter(next, c1aDrain);
  if (choiceId === "c1c") next = startC1cEncounter(next);
  return next;
}

export function confirmLoadout(state: GameState): GameState {
  if (state.equipmentConfirmed) return state;
  const scene = SCENE_BY_ID[state.sceneId];
  if (scene?.kind !== "equipment") return state;
  if (!canConfirmLoadout(state.draftLoadout)) return state;
  const equipped = {
    ...state,
    inventory: { ...state.draftLoadout },
    equipmentConfirmed: true,
    draftLoadout: {},
  };
  return scene.continueTo
    ? enterScene(equipped, scene.continueTo)
    : withQuestProgress(equipped, { sceneId: scene.id, blockId: "equipment" });
}

export function restart(): GameState {
  return createInitialState();
}
