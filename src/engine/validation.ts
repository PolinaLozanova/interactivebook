import { CATALOG, QUEST_ITEMS, STARTING_CATALOG } from "@/content/items";
import { SCENES } from "@/content/scenes";

export type ContentIssue = {
  level: "error" | "warning";
  message: string;
};

export function validateContent(): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const sceneIds = new Set<string>();
  const itemIds = new Set(CATALOG.map((item) => item.id));
  const questIds = new Set(QUEST_ITEMS.map((item) => item.id));

  for (const scene of SCENES) {
    if (sceneIds.has(scene.id)) {
      issues.push({ level: "error", message: `Duplicate scene id: ${scene.id}` });
    }
    sceneIds.add(scene.id);
  }

  for (const scene of SCENES) {
    if (scene.check) {
      const { onPass, onFail, onDefeat } = scene.check;
      for (const target of [onPass, onFail, onDefeat]) {
        if (target && !sceneIds.has(target)) {
          issues.push({
            level: "error",
            message: `${scene.id} check points to missing ${target}`,
          });
        }
      }
    }
    if (scene.continueTo && !sceneIds.has(scene.continueTo)) {
      issues.push({
        level: "error",
        message: `${scene.id} continues to missing ${scene.continueTo}`,
      });
    }
    for (const choice of scene.choices ?? []) {
      if (choice.requires && !itemIds.has(choice.requires.itemId)) {
        issues.push({
          level: "error",
          message: `${scene.id}/${choice.id} requires unknown item ${choice.requires.itemId}`,
        });
      }
      if (choice.unwritten) {
        if (choice.to) {
          issues.push({
            level: "warning",
            message: `${scene.id}/${choice.id} is unwritten but has a destination`,
          });
        }
        continue;
      }
      if (!choice.to || !sceneIds.has(choice.to)) {
        issues.push({
          level: "error",
          message: `${scene.id}/${choice.id} points to missing scene`,
        });
      }
    }
    for (const effect of scene.enterEffects ?? []) {
      if (effect.type === "addItem" && !itemIds.has(effect.itemId)) {
        issues.push({
          level: "error",
          message: `${scene.id} awards unknown item ${effect.itemId}`,
        });
      }
      if ((effect.type === "addQuestItem" || effect.type === "removeQuestItem") &&
        !questIds.has(effect.itemId)) {
        issues.push({
          level: "error",
          message: `${scene.id} references unknown quest item ${effect.itemId}`,
        });
      }
    }
  }

  if (STARTING_CATALOG.length !== 9) {
    issues.push({
      level: "error",
      message: `Starting catalog must have 9 items, has ${STARTING_CATALOG.length}`,
    });
  }

  return issues;
}
