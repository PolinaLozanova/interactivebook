import { SCENE_BY_ID, START_SCENE_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import type { Choice, GameState, Scene, SceneId } from "./types";
import { visibleChoiceLabel } from "./choiceLabel";
import { qtyOf } from "./inventory";
import { decisionWeight, sceneOpensSection } from "./reading";

const CHAPTER_CODE = /^[АБВABC][123][абвabc]?[.)]?\s*[·.]?\s*/u;
const CHOSEN_PREFIX = /^Избран отговор:\s*/u;

export type DiaryPath = {
  label: string;
};

export type DiaryEntry = {
  sceneId: SceneId;
  choiceId: string;
  title: string;
  summary: string;
  fork: boolean;
  untaken: DiaryPath[];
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
  return plainTitle(scene.title || scene.kicker || "");
}

function chapterTitle(scene: Scene): string {
  if (scene.id === START_SCENE_ID) return plainTitle(scene.kicker || scene.title || "");
  return diaryEntryTitle(scene);
}

/** Authored diary line, or the choice as the player saw it, in one line. */
export function diarySummary(choice: Choice): string {
  if (choice.diary?.trim()) return oneLine(choice.diary);
  return oneLine(visibleChoiceLabel(choice.label));
}

export function choiceWillCommit(state: GameState, choiceId: string): boolean {
  const scene = SCENE_BY_ID[state.sceneId];
  const choice = scene?.choices?.find((item) => item.id === choiceId);
  if (!scene || !choice || choice.unwritten) return false;
  if (state.decisions.some((entry) => entry.sceneId === scene.id)) return false;
  if (
    choice.requires &&
    qtyOf(state.inventory, choice.requires.itemId) < choice.requires.qty
  ) {
    return false;
  }
  return true;
}

function entryFor(scene: Scene, choiceId: string): DiaryEntry | null {
  const chosen = scene.choices?.find((choice) => choice.id === choiceId);
  if (!chosen) return null;
  const siblings = scene.choices ?? [];
  return {
    sceneId: scene.id,
    choiceId,
    title: diaryEntryTitle(scene),
    summary: diarySummary(chosen),
    fork: decisionWeight(scene.id) === "fork" && siblings.length > 1,
    untaken: siblings
      .filter((choice) => choice.id !== choiceId)
      .map((choice) => ({ label: diarySummary(choice) }))
      .filter((path) => path.label.length > 0),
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
      current = { id: sceneId, title: chapterTitle(scene), entries: [] };
      chapters.push(current);
    }
    const choiceId = choiceByScene.get(sceneId);
    if (!choiceId) continue;
    const entry = entryFor(scene, choiceId);
    if (entry) current.entries.push(entry);
  }

  return chapters.filter((chapter) => chapter.entries.length > 0);
}
