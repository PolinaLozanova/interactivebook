import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import {
  KILNS_SCENE_ID,
  KILNS_TEXT,
  kilnsParagraphs,
} from "@/content/kilns";
import { SCENE_BY_ID, SCENES } from "@/content/scenes";
import { CATALOG, QUEST_BY_ID } from "@/content/items";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import { buildStream } from "./reading";
import { createInitialState } from "./state";

function packItems(state: ReturnType<typeof createInitialState>, ids: string[]) {
  let next = state;
  for (const id of ids) {
    next = reduce(next, { type: "draft", itemId: id, delta: 1 });
  }
  return reduce(next, { type: "confirmLoadout" });
}

function playToA2() {
  let state = legacyRouteFixture("choose_a");
  state = packItems(
    state,
    CATALOG.slice(0, 6).map((item) => item.id),
  );
  return reduce(state, { type: "choose", choiceId: "a2" });
}

function paragraphsOf(
  state: ReturnType<typeof createInitialState>,
  sceneId: string,
) {
  return buildStream(state)
    .filter(
      (block) =>
        block.kind === "paragraph" &&
        block.sceneId === sceneId &&
        "text" in block,
    )
    .map((block) => ("text" in block ? block.text : ""));
}

function allParagraphs(state: ReturnType<typeof createInitialState>) {
  return buildStream(state)
    .filter((block) => block.kind === "paragraph" && "text" in block)
    .map((block) => ("text" in block ? block.text : ""));
}

describe("A2 at the hut", () => {
  it("waits for the cart from the kilns and offers the slit or the listening post", () => {
    const state = playToA2();
    const a2 = SCENE_BY_ID.a2!;
    expect(state.sceneId).toBe("a2");
    expect(state.flags).toContain("kiln_lead");
    expect(paragraphsOf(state, "a2")).toEqual(a2.paragraphs);
    expect(a2.paragraphs.join("\n")).toContain("Втори ден висим тук с тоя.");
    expect(a2.paragraphs.join("\n")).toContain("— Тихо. Ето ти вода.");
    expect(a2.paragraphs.join("\n")).toContain("заскърцват колела");
    expect(a2.paragraphs.at(-1)).toBe("Как ще постъпиш?");
    expect(a2.choices?.map((choice) => choice.id)).toEqual(["a2_slit", "a2_listen"]);
    expect(a2.choices?.every((choice) => !choice.unwritten)).toBe(true);
    expect(a2.choices?.every((choice) => choice.label.startsWith("Ще "))).toBe(true);
  });

  it("drops the old forks, encounters and the sealed note", () => {
    for (const id of ["a2a", "a2b", "a2c", "a2_withdraw", "a2_track"]) {
      expect(SCENE_BY_ID[id]).toBeUndefined();
    }
    expect(QUEST_BY_ID.sealed_note).toBeUndefined();
    const text = SCENES.map((scene) => scene.paragraphs.join("\n")).join("\n");
    expect(text).not.toContain("капрата");
    expect(text).not.toContain("На брода не спираш");
  });

  it("talks with Deren through the slit, leaves him and takes his path to the kilns", () => {
    const slit = reduce(playToA2(), { type: "choose", choiceId: "a2_slit" });
    expect(slit.visited).toContain("a2_slit");
    expect(slit.encounter).toBeNull();
    for (const flag of ["brenor_climbed_alone", "deren_named", "deren_promise", "deren_prisoner"]) {
      expect(slit.flags).toContain(flag);
    }
    expect(slit.flags).not.toContain("deren_rescued");
    const text = paragraphsOf(slit, "a2_slit").join("\n");
    expect(text).toContain("— Казвам се Дерен. Хижата е моя.");
    expect(text).toContain("— Казва се Бренор — отвръщаш накрая. — Той ми е като баща.");
    expect(text).toContain("— Ще дойда за теб при пещите. Обещавам ти.");
    expect(text).toContain("стара пътека вляво");

    expect(slit.visited).toContain(KILNS_SCENE_ID);
    const kilns = kilnsParagraphs(slit);
    expect(kilns.slice(0, KILNS_TEXT.a2Slit.length)).toEqual(KILNS_TEXT.a2Slit);
    expect(kilns).toContain(KILNS_TEXT.appearDeren);
    expect(kilns).not.toContain(KILNS_TEXT.a2Listen[0]);
  });

  it("listens to the carter, follows the cart and sees where Deren is taken", () => {
    const listen = reduce(playToA2(), { type: "choose", choiceId: "a2_listen" });
    expect(listen.visited).toContain("a2_listen");
    expect(listen.encounter).toBeNull();
    expect(listen.flags).toEqual(expect.arrayContaining(["kiln_cages_heard", "deren_prisoner"]));
    expect(listen.flags).not.toContain("deren_named");
    const text = paragraphsOf(listen, "a2_listen").join("\n");
    expect(text).toContain("Отпред на седалката седи само един човек.");
    expect(text).toContain("прави клетки за войниците");
    expect(text).toContain("Пускаш дръжката.");

    const kilns = kilnsParagraphs(listen);
    expect(kilns.slice(0, KILNS_TEXT.a2Listen.length)).toEqual(KILNS_TEXT.a2Listen);
    expect(kilns).toContain(KILNS_TEXT.appearFirst);
    expect(kilns).not.toContain(KILNS_TEXT.appearDeren);
    expect(allParagraphs(listen)).not.toContain(KILNS_TEXT.a2Slit[0]);
  });

  it("rewinds saves from the retired A2 forks to the A2 choice", () => {
    const a2 = playToA2();
    const legacy = serialize(a2);
    const raw = {
      ...legacy,
      contentVersion: "2026-11-27-v3b",
      state: {
        ...legacy.state,
        sceneId: "a2_track",
        visited: [...a2.visited, "a2c", "a2_track"],
        appliedEnter: [...a2.appliedEnter, "a2c", "a2_track"],
        decisions: [...a2.decisions, { sceneId: "a2", choiceId: "a2c" }],
        questItems: [...a2.questItems, "sealed_note"],
        flags: [...a2.flags, "deren_prisoner", "rear_door_hint"],
      },
    };
    const parsed = parseSave(JSON.stringify(raw));
    expect(parsed?.state.sceneId).toBe("a2");
    expect(parsed?.state.visited.at(-1)).toBe("a2");
    expect(parsed?.state.decisions.some((entry) => entry.sceneId === "a2")).toBe(false);
    expect(parsed?.state.questItems).not.toContain("sealed_note");
    expect(parsed?.state.flags).not.toContain("rear_door_hint");
    expect(parsed?.state.flags).toContain("kiln_lead");
    expect(parsed?.presentation.cursor).toEqual({ sceneId: "a2", blockId: "choices", word: 0 });
  });
});
