import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuestItemInspection } from "@/components/book/QuestItemInspection";
import { confiscateGear } from "@/engine/effects";
import { withQuestProgress } from "@/engine/quest_progress";
import { createInitialState } from "@/engine/state";
import { canInspectQuestItem } from "./questInspection";
import { QUEST_BY_ID } from "./items";

describe("quest item inspection", () => {
  it("only offers inspection after the existing acquisition milestones", () => {
    const start = createInitialState();
    expect(canInspectQuestItem(start, "brenor_clasp")).toBe(false);
    expect(canInspectQuestItem(start, "cooperation_order")).toBe(false);
    const clasp = withQuestProgress(start, { sceneId: "prologue", blockId: "p:12" });
    expect(canInspectQuestItem(clasp, "brenor_clasp")).toBe(true);
    expect(canInspectQuestItem(clasp, "cooperation_order")).toBe(false);
    const ready = withQuestProgress({ ...clasp, visited: [...clasp.visited, "prologue_equipment"] }, {
      sceneId: "prologue_equipment", blockId: "p:0",
    });
    expect(canInspectQuestItem(ready, "cooperation_order")).toBe(true);
    expect(canInspectQuestItem(ready, "fortress_map")).toBe(false);
    const captured = confiscateGear(ready);
    expect(canInspectQuestItem(captured, "cooperation_order")).toBe(false);
    expect(canInspectQuestItem(captured, "brenor_clasp")).toBe(true);
  });

  it("shows the actual authorization without revealing the subject of the mission", () => {
    const order = renderToStaticMarkup(createElement(QuestItemInspection, { id: "cooperation_order" }));
    expect(order).toContain("До местната стража");
    expect(order).toContain("Калиан, воин от крепостта Варден");
    expect(order).toContain("Нареждам да му бъде оказано необходимото съдействие");
    expect(order).toContain("Началник на крепостта Варден");
    expect(order).toContain("Командир Мартен");
    expect(order).toContain("Печат с герба на Варден");
    expect(order).toContain("/images/items/varden_seal_crest.png");
    expect(order).not.toContain(QUEST_BY_ID.cooperation_order!.description);
    expect(order).not.toContain("Орвен");
    expect(order).not.toContain("Ваел");
    expect(order).not.toContain("Бренор");
    expect(order).not.toContain("Северния пост");
    const clasp = renderToStaticMarkup(createElement(QuestItemInspection, { id: "brenor_clasp" }));
    expect(clasp).toContain(QUEST_BY_ID.brenor_clasp!.description);
    expect(clasp).toContain("/images/items/brenor_clasp.png");
  });
});
