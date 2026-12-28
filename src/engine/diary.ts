import { applyCast } from "@/content/cast";
import { SCENE_BY_ID } from "@/content/scenes";
import { choicesForScene, choiceVisible } from "./c1a_choices";
import { UI } from "@/content/ui";
import type { Choice, Effect, GameState, Scene, SceneId } from "./types";
import { visibleChoiceLabel } from "./choiceLabel";
import { qtyOf } from "./inventory";
import { decisionWeight, sceneOpensSection } from "./reading";

const CHAPTER_CODE = /^[АБВABC][123][абвabc]?[.)]?\s*[·.]?\s*/u;
const CHOSEN_PREFIX = /^Избран отговор:\s*/u;

export type DiaryPath = {
  id: string;
  label: string;
  chosen: boolean;
};

export type DiaryEntry = {
  sceneId: SceneId;
  choiceId: string;
  title: string;
  summary: string;
  fork: boolean;
  paths: DiaryPath[];
};

export type DiaryChapter = {
  id: SceneId;
  title: string;
  entries: DiaryEntry[];
};

function oneLine(text: string): string {
  return text.replace(CHOSEN_PREFIX, "").replace(/\s+/g, " ").trim();
}

function plainTitle(text: string): string {
  return oneLine(text.replace(CHAPTER_CODE, ""));
}

/** The scene name a player sees, without a route code. */
export function diaryEntryTitle(scene: Scene): string {
  if (scene.kind === "unwritten") return UI.unwrittenTitle;
  return applyCast(plainTitle(scene.title || scene.kicker || ""));
}

/**
 * The choice as the player saw it, in one line. An authored line tells what came of the choice,
 * so it is only for the path taken, once that road has been read.
 */
export function diarySummary(choice: Choice, lived = false): string {
  if (lived && choice.diary?.trim()) return applyCast(oneLine(choice.diary));
  return applyCast(oneLine(visibleChoiceLabel(choice.label)));
}

export function choiceWillCommit(state: GameState, choiceId: string): boolean {
  const scene = SCENE_BY_ID[state.sceneId];
  const choice = scene?.choices?.find((item) => item.id === choiceId);
  if (!scene || !choice || choice.unwritten || !choiceVisible(state, choice)) return false;
  if (scene.kind === "equipment" && !state.equipmentConfirmed) return false;
  if (state.decisions.some((entry) => entry.sceneId === scene.id)) return false;
  if (
    choice.requires &&
    qtyOf(state.inventory, choice.requires.itemId) < choice.requires.qty
  ) {
    return false;
  }
  return true;
}

/** Facts set by this choice or by anything read after it did not exist when the reader chose. */
function stateAtChoice(sceneId: SceneId, state: GameState): GameState {
  const reached = state.visited.indexOf(sceneId);
  const early = new Set<string>();
  const late = new Set<string>();
  const collect = (effects: readonly Effect[] | undefined, into: Set<string>) => {
    for (const effect of effects ?? []) if (effect.type === "setFlag") into.add(effect.flag);
  };
  state.visited.forEach((id, index) => {
    const visitedScene = SCENE_BY_ID[id];
    collect(visitedScene?.enterEffects, index <= reached ? early : late);
    const made = state.decisions.find((entry) => entry.sceneId === id);
    collect(
      visitedScene?.choices?.find((choice) => choice.id === made?.choiceId)?.effects,
      index < reached ? early : late,
    );
  });
  return { ...state, flags: state.flags.filter((flag) => early.has(flag) || !late.has(flag)) };
}

function entryFor(scene: Scene, choiceId: string, state: GameState): DiaryEntry | null {
  const chosen = scene.choices?.find((choice) => choice.id === choiceId);
  if (!chosen) return null;
  const then = stateAtChoice(scene.id, state);
  const siblings = (scene.choices ?? []).filter((choice) =>
    choice === chosen || choiceVisible(then, choice));
  const cellarFindings = choiceId === "c1c" && state.visited.includes("c1c_escape")
    ? [
        state.flags.includes("kiln_lead") && "Научих, че са откарали пленници при старите пещи, нагоре от разклона.",
        state.flags.includes("taren_dead") && state.flags.includes("merik_dead") && "Тарен и Мерик бяха убити при решетката.",
        state.flags.includes("orven_alerted_to_fugitive") &&
          applyCast("Чух как докладваха на Орвен, че един човек се е измъкнал."),
      ].filter(Boolean)
    : [];
  // Without a trap in the pack the page offered the sword alone. A trap kept is still in the pack.
  const written = scene.id === "c1a" ? choicesForScene(state, "c1a").find((choice) => choice.id === choiceId) ?? chosen : chosen;
  // Every authored line ends on the road to the kilns.
  const summary = [diarySummary(written, state.visited.includes("kilns")), ...cellarFindings].join(" ");
  return {
    sceneId: scene.id,
    choiceId,
    title: diaryEntryTitle(scene),
    summary,
    fork: decisionWeight(scene.id) === "fork" && siblings.length > 1,
    paths: siblings.map((choice) => ({
      id: choice.id,
      label: choice === chosen ? summary : diarySummary(choice),
      chosen: choice === chosen,
    })).filter((path) => path.label.length > 0),
  };
}

/** Committed choices, grouped by the section they were made in. */
export function diaryChapters(state: GameState): DiaryChapter[] {
  const choiceByScene = new Map(
    state.decisions.map((entry) => [entry.sceneId, entry.choiceId]),
  );
  const chapters: DiaryChapter[] = [];
  let current: DiaryChapter | null = null;

  for (const sceneId of state.visited) {
    const scene = SCENE_BY_ID[sceneId];
    if (!scene) continue;
    if (!current || sceneOpensSection(sceneId)) {
      current = { id: sceneId, title: diaryEntryTitle(scene), entries: [] };
      chapters.push(current);
    }
    const choiceId = choiceByScene.get(sceneId);
    if (!choiceId) continue;
    const entry = entryFor(scene, choiceId, state);
    if (entry) current.entries.push(entry);
  }

  return chapters.filter((chapter) => chapter.entries.length > 0);
}
