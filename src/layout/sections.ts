import { SCENE_BY_ID, SCENES } from "@/content/scenes";
import { createInitialState } from "@/engine/state";
import {
  buildStream,
  decisionWeight,
  sceneOpensSection,
  type StreamBlock,
} from "@/engine/reading";
import type { GameState, SceneId } from "@/engine/types";

export type ManuscriptSection = {
  id: string;
  sceneIds: SceneId[];
};

export type SectionVariant = ManuscriptSection & {
  equipmentConfirmed: boolean;
};

function chain(startId: SceneId): SceneId[] {
  const sceneIds: SceneId[] = [];
  const seen = new Set<SceneId>();
  let id: SceneId | undefined = startId;
  while (id && !seen.has(id)) {
    if (sceneIds.length > 0 && sceneOpensSection(id)) break;
    const current: SceneId = id;
    const nextId: SceneId | undefined = SCENE_BY_ID[current]?.continueTo;
    if (!SCENE_BY_ID[current]) break;
    seen.add(current);
    sceneIds.push(current);
    id = nextId;
  }
  return sceneIds;
}

/** One section per spread-opening scene, plus the linear scenes that follow it. */
export function manuscriptSections(): ManuscriptSection[] {
  const openers = SCENES.filter((scene) => sceneOpensSection(scene.id)).map(
    (scene) => scene.id,
  );
  const sections: ManuscriptSection[] = openers.map((id) => ({
    id,
    sceneIds: chain(id),
  }));
  const covered = new Set(sections.flatMap((section) => section.sceneIds));
  for (const scene of SCENES) {
    if (covered.has(scene.id)) continue;
    const sceneIds = chain(scene.id);
    sections.push({ id: scene.id, sceneIds });
    for (const id of sceneIds) covered.add(id);
  }
  return sections;
}

export function sectionVariants(section: ManuscriptSection): SectionVariant[] {
  const base: SectionVariant = { ...section, equipmentConfirmed: false };
  const hasGear = section.sceneIds.some(
    (id) => SCENE_BY_ID[id]?.kind === "equipment",
  );
  if (!hasGear) return [base];
  return [
    base,
    {
      id: `${section.id}#ready`,
      sceneIds: section.sceneIds,
      equipmentConfirmed: true,
    },
  ];
}

export function sectionDecisions(sceneIds: SceneId[]): GameState["decisions"] {
  const decisions: GameState["decisions"] = [];
  for (const sceneId of sceneIds) {
    const choices = SCENE_BY_ID[sceneId]?.choices ?? [];
    const choice =
      choices.find((item) => item.to && !item.requires) ??
      choices.find((item) => item.to);
    if (!choice) continue;
    decisions.push({ sceneId, choiceId: choice.id });
  }
  return decisions;
}

export function pickChangesFlow(decisions: GameState["decisions"]): boolean {
  return decisions.some((entry) => decisionWeight(entry.sceneId) === "micro");
}

export function sectionState(
  sceneIds: SceneId[],
  options?: { decisions?: GameState["decisions"]; equipmentConfirmed?: boolean },
): GameState {
  const base = createInitialState();
  return {
    ...base,
    sceneId: sceneIds.at(-1) ?? base.sceneId,
    visited: sceneIds.length ? sceneIds : base.visited,
    equipmentConfirmed: options?.equipmentConfirmed ?? false,
    decisions: options?.decisions ?? [],
  };
}

export function sectionBlocks(
  sceneIds: SceneId[],
  options?: { picked?: boolean; equipmentConfirmed?: boolean },
): { blocks: StreamBlock[]; decisions: GameState["decisions"]; state: GameState } {
  const decisions = options?.picked ? sectionDecisions(sceneIds) : [];
  const state = sectionState(sceneIds, {
    decisions,
    equipmentConfirmed: options?.equipmentConfirmed,
  });
  return { blocks: buildStream(state), decisions, state };
}
