import { a1aBranchFromChoice } from "@/content/a1a";
import { a1bBranchFromChoice } from "@/content/a1b";
import { a1cBranchFromChoice } from "@/content/a1c";
import { b1aFromChoice } from "@/content/b1a";
import { b1bFromChoice } from "@/content/b1b";
import { b2aFromChoice } from "@/content/b2a";
import { b2bFromChoice } from "@/content/b2b";
import { c1aDrainBranchFromChoice } from "@/content/c1a";
import { addFlag, canRetreatBoss, humanVael, isBossId, isEdrianId } from "@/content/bosses";
import { SCENE_BY_ID } from "@/content/scenes";
import {
  startA1aEncounter,
  startA1bEncounter,
  startA1cEncounter,
  applyB2bInnerChoice,
  startB1aEncounter,
  startB1bEncounter,
  startB2aEncounter,
  startB2bEncounter,
  startBossEncounter,
  startC1aDrainEncounter,
  startC1cEncounter,
} from "./encounter";
import { CATALOG_BY_ID } from "@/content/items";
import { choiceVisible } from "./c1a_choices";
import { addItem, canConfirmLoadout, qtyOf, removeItem } from "./inventory";
import { applyEffects } from "./effects";
import { rollDie } from "./combat";
import { withQuestProgress } from "./quest_progress";
import { createInitialState } from "./state";
import type { GameState, SceneId } from "./types";

function enterScene(state: GameState, sceneId: SceneId): GameState {
  if (isEdrianId(sceneId) && state.flags.includes("edran_cut")) {
    return enterScene(state, "finale_stance");
  }
  if (
    sceneId === "land_marten" &&
    state.flags.includes("gear_confiscated") &&
    !state.visited.includes("land_blade")
  ) {
    return enterScene(state, "land_blade");
  }
  if (
    sceneId === "cell_land_late" &&
    state.flags.includes("gear_confiscated") &&
    !state.visited.includes("cell_blade")
  ) {
    return enterScene(state, "cell_blade");
  }
  if (
    sceneId === "path_meet" &&
    state.flags.includes("gear_confiscated") &&
    !state.visited.includes("path_blade")
  ) {
    return enterScene(state, "path_blade");
  }
  if (
    sceneId === "path_ashore" &&
    state.flags.includes("ditch_early") &&
    !state.flags.includes("ditch_settled")
  ) {
    return enterScene(state, "path_water");
  }
  if (
    sceneId === "land_care" &&
    state.health >= state.maxHealth &&
    !state.flags.includes("land_life_full")
  ) {
    state = addFlag(state, "land_life_full");
  }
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
  if (sceneId === "finale_stance" && humanVael(next.flags)) {
    next = addFlag(next, "vael_human");
  }
  if ((isEdrianId(sceneId) || sceneId === "vael") && next.encounter?.id !== sceneId) {
    next = startBossEncounter(next);
  }
  return next;
}

export function settleBoss(state: GameState): GameState {
  const encounter = state.encounter;
  if (!encounter || !isBossId(encounter.id) || !encounter.aftermathRevealed) return state;
  const cleared: GameState = { ...state, encounter: null };
  if (encounter.phase === "defeat") {
    return enterScene(cleared, isEdrianId(encounter.id) ? "edrian_death" : "vael_death");
  }
  if (encounter.phase !== "victory") return state;
  if (isEdrianId(encounter.id)) {
    return enterScene(cleared, encounter.bossAtRite ? "rite_cut" : "edrian_down");
  }
  return enterScene(addFlag(cleared, "vael_killed"), "finale_end");
}

export function retreatBoss(state: GameState): GameState {
  const encounter = state.encounter;
  if (!encounter || !canRetreatBoss(state)) return state;
  const cleared: GameState = { ...state, encounter: null };
  if (isEdrianId(encounter.id)) {
    if (!encounter.bossAtRite) return enterScene(cleared, "rite");
    if (cleared.flags.includes("seal_delayed") || cleared.flags.includes("rite_open")) {
      return enterScene(cleared, "finale_stance");
    }
    return enterScene(addFlag(cleared, "rite_failed"), "finale_stance");
  }
  if (encounter.bossKind === "vael_spirit") {
    return enterScene(addFlag(cleared, "spirit_kept"), "finale_end");
  }
  return enterScene(addFlag(cleared, "vael_spared"), "finale_end");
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
  const braced = !passed &&
    sceneId === "ambush_coffin_check" &&
    state.flags.includes("stern_held");
  const health = braced
    ? state.health
    : Math.max(0, state.health - (passed ? 0 : (check.damage ?? 0)));
  const destination = passed
    ? check.onPass
    : braced
      ? "ambush_coffin_braced"
      : health === 0 && check.onDefeat
        ? check.onDefeat
        : check.onFail;
  return enterScene({
    ...state,
    health,
    flags: [...state.flags, `story_roll:${sceneId}:${die}`],
  }, destination);
}

function resolvePack(state: GameState, choiceId: string): GameState {
  const pending = state.pendingGain;
  if (!pending) return state;
  const decisions = [
    ...state.decisions,
    { sceneId: state.sceneId, choiceId },
  ];
  if (choiceId === "pack_skip_find") {
    return enterScene({ ...state, decisions, pendingGain: null }, pending.declineTo);
  }
  const prefix = "pack_drop_";
  if (!choiceId.startsWith(prefix)) return state;
  const itemId = choiceId.slice(prefix.length);
  const dropped = removeItem(state.inventory, itemId, 1);
  if (!dropped.ok) return state;
  const gained = addItem(dropped.inventory, pending.itemId, pending.qty);
  if (!gained.ok) return state;
  return enterScene(
    { ...state, decisions, inventory: gained.inventory, pendingGain: null },
    pending.acceptTo,
  );
}

export function choose(
  state: GameState,
  choiceId: string,
  random = Math.random,
): GameState {
  void random;
  if (state.sceneId === "pack_full") return resolvePack(state, choiceId);
  const scene = SCENE_BY_ID[state.sceneId];
  if (scene?.kind === "equipment" && !state.equipmentConfirmed) return state;
  const choice = scene?.choices?.find((item) => item.id === choiceId);
  if (!choice) return state;
  if (choice.unwritten || !choiceVisible(state, choice)) return state;
  if (state.decisions.some((entry) => entry.sceneId === scene?.id)) return state;
  if (
    choice.requires &&
    qtyOf(state.inventory, choice.requires.itemId) < choice.requires.qty
  ) {
    return state;
  }
  if (choice.requiresWounded && state.health >= state.maxHealth) return state;

  const decisions = [
    ...state.decisions,
    { sceneId: state.sceneId, choiceId },
  ];
  let next: GameState = { ...state, decisions };
  if (choice.requires && CATALOG_BY_ID[choice.requires.itemId]?.kind === "consumable") {
    const spent = removeItem(
      next.inventory,
      choice.requires.itemId,
      choice.requires.qty,
    );
    if (!spent.ok) return state;
    next = { ...next, inventory: spent.inventory };
  }
  const effects = choice.effects ?? [];
  const rest = effects.filter((effect) => effect.type !== "addItem");
  const gains = effects.filter((effect) => effect.type === "addItem");
  if (rest.length) next = applyEffects(next, rest);
  for (const gain of gains) {
    if (gain.type !== "addItem") continue;
    const fitted = addItem(next.inventory, gain.itemId, gain.qty);
    if (!fitted.ok) {
      if (!choice.to || !choice.declineTo) return state;
      return enterScene(
        {
          ...next,
          pendingGain: {
            itemId: gain.itemId,
            qty: gain.qty,
            acceptTo: choice.to,
            declineTo: choice.declineTo,
          },
        },
        "pack_full",
      );
    }
    next = { ...next, inventory: fitted.inventory };
  }

  if (choice.to) next = enterScene(next, choice.to);
  const a1a = a1aBranchFromChoice(choiceId);
  if (a1a) next = startA1aEncounter(next, a1a);
  const a1b = a1bBranchFromChoice(choiceId);
  if (a1b) next = startA1bEncounter(next, a1b);
  const a1c = a1cBranchFromChoice(choiceId);
  if (a1c) next = startA1cEncounter(next, a1c);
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
