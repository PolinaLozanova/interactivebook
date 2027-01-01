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
    const clasp = withQuestProgress(start, { sceneId: "prologue_rider", blockId: "p:8" });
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
    expect(clasp).toContain("/images/film/item-brenor_clasp.webp");
  });

  it("gives the old order only after Kalian puts it away, and shows only what he has read", () => {
    const base = { ...createInitialState(), visited: ["prologue", "prologue_equipment", "seat_entry", "seat_record_scene"] };
    const at = (blockId: string) => withQuestProgress(base, { sceneId: "seat_record_scene", blockId });
    expect(canInspectQuestItem(at("p:4"), "father_order")).toBe(false);
    const found = at("p:5");
    expect(canInspectQuestItem(found, "father_order")).toBe(true);
    expect(found.inventory).toEqual(base.inventory);
    expect(found.flags).not.toContain("order_known");
    const older = withQuestProgress({ ...base, visited: [...base.visited, "rite"] }, { sceneId: "rite", blockId: "p:0" });
    expect(canInspectQuestItem(older, "father_order")).toBe(true);
    const elsewhere = { ...base, visited: ["prologue", "prologue_equipment", "seat_entry", "rite"] };
    expect(withQuestProgress(elsewhere, { sceneId: "rite", blockId: "p:9" }).questItems).not.toContain("father_order");

    const sheet = renderToStaticMarkup(createElement(QuestItemInspection, { id: "father_order" }));
    expect(sheet).toContain("името на баща ти");
    expect(sheet).toContain("Печатът в долния край не ти е познат");
    for (const hidden of ["Ваел", "Радмир", "Едран", "Мартен", "<img"]) expect(sheet).not.toContain(hidden);
  });
});
