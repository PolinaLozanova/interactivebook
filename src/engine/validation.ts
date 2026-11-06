import { CATALOG, QUEST_ITEMS } from "@/content/items";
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
      if (effect.type === "addQuestItem" && !questIds.has(effect.itemId)) {
        issues.push({
          level: "error",
          message: `${scene.id} awards unknown quest item ${effect.itemId}`,
        });
      }
    }
  }

  if (CATALOG.length !== 10) {
    issues.push({
      level: "error",
      message: `Starting catalog must have 10 items, has ${CATALOG.length}`,
    });
  }

  return issues;
}
