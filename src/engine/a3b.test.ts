import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import { KILNS_SCENE_ID, KILNS_TEXT } from "@/content/kilns";
import { SCENE_BY_ID } from "@/content/scenes";
import { reduce } from "./game";
import { occupiedSlots } from "./inventory";
import { parseSave, serialize } from "./persistence";
import { buildStream, revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";

function packItems(state: ReturnType<typeof createInitialState>, ids: string[]) {
  let next = state;
  for (const id of ids) {
    next = reduce(next, { type: "draft", itemId: id, delta: 1 });
  }
  return reduce(next, { type: "confirmLoadout" });
}

function playToA3() {
  let state = revealLinearContinuations(createInitialState());
  state = reduce(state, { type: "choose", choiceId: "choose_a" });
  state = packItems(
    state,
    CATALOG.slice(0, 6).map((item) => item.id),
  );
  return reduce(state, { type: "choose", choiceId: "a3" });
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

describe("A3 fork and A3b capture", () => {
  it("keeps cellar cues on the shared hut scene for A1 and A2", () => {
    const hut = playToA3();
    expect(paragraphsOf(hut, "a_arrival").join("\n")).toContain(
      "— Вода — прошепва глас. — Моля ви.",
    );
    let state = revealLinearContinuations(createInitialState());
    state = reduce(state, { type: "choose", choiceId: "choose_a" });
    state = packItems(
      state,
      CATALOG.slice(0, 6).map((item) => item.id),
    );
    const a1Scene = reduce(state, { type: "choose", choiceId: "a1" });
    const a2Scene = reduce(state, { type: "choose", choiceId: "a2" });
    expect(paragraphsOf(a1Scene, "a_arrival").join("\n")).toContain(
      "— Вода — прошепва глас. — Моля ви.",
    );
    expect(paragraphsOf(a2Scene, "a_arrival").join("\n")).toContain(
      "— Вода — прошепва глас. — Моля ви.",
    );
  });

  it("offers the upper road and the ford, without A3v or route codes", () => {
    const a3 = playToA3();
    expect(a3.sceneId).toBe("a3");
    const hutChoice = SCENE_BY_ID.a_arrival?.choices?.find(
      (choice) => choice.id === "a3",
    );
    expect(hutChoice?.label).toBe(
      "Ще последваш коловозите към тесния горски път.",
    );
    expect(hutChoice?.label).not.toContain("пленниците");
    const a3Text = paragraphsOf(a3, "a3").join(" ");
    expect(a3Text).toContain("чуваш как каруца потегля");
    expect(a3Text).toContain("не виждаш кого возят");
    expect(a3Text).toContain("Коловозите следват склона");
    expect(a3Text).toContain("слиза към плитчината на реката");
    expect(a3Text).not.toContain("гласът от избата");
    expect(a3Text).not.toContain("тежко натоварена");
    expect(SCENE_BY_ID.a3?.kicker).toBe("Разклонът");
    expect(SCENE_BY_ID.a3b?.kicker).toBe("Към брода");
    expect(SCENE_BY_ID.a3b_kilns?.kicker).toBeUndefined();
    expect(SCENE_BY_ID.a3b_kilns?.title).toBeUndefined();
    expect(SCENE_BY_ID.a3?.choices?.map((choice) => choice.id)).toEqual([
      "a3a",
      "a3b",
    ]);
    expect(SCENE_BY_ID.a3?.choices?.some((choice) => choice.id === "a3c")).toBe(
      false,
    );
  });

  it("keeps the signal wire on A3a as a pending continuation", () => {
    const a3a = reduce(playToA3(), { type: "choose", choiceId: "a3a" });
    expect(a3a.sceneId).toBe("a3a");
    expect(paragraphsOf(a3a, "a3a").join(" ")).toContain("метални пластини");
    expect(a3a.inventory).toEqual(playToA3().inventory);
    const blocked = reduce(a3a, { type: "choose", choiceId: "a3a_wire" });
    expect(blocked.sceneId).toBe("a3a");
    expect(blocked.decisions.some((entry) => entry.choiceId === "a3a_wire")).toBe(
      false,
    );
  });

  it("captures at the ford, confiscates gear once, and holds two pending replies", () => {
    const before = playToA3();
    const pack = { ...before.inventory };
    const captured = reduce(before, { type: "choose", choiceId: "a3b" });
    expect(captured.sceneId).toBe("a3b_kilns");
    expect(captured.visited).toEqual(
      expect.arrayContaining(["a3b", "a3b_kilns"]),
    );
    expect(captured.visited).not.toContain(KILNS_SCENE_ID);
    expect(paragraphsOf(captured, "a3b").join(" ")).toContain(
      "Видя ли каруца по горния път?",
    );
    expect(paragraphsOf(captured, "a3b").join(" ")).toContain(
      "Конят се измъкна от двора",
    );
    expect(paragraphsOf(captured, "a3b_kilns").join(" ")).toContain(
      "Мечът и раницата ти ги няма",
    );
    expect(occupiedSlots(captured.inventory)).toBe(0);
    expect(captured.confiscatedInventory).toEqual(pack);
    expect(captured.flags).toContain("gear_confiscated");
    expect(captured.questItems).toContain("brenor_clasp");
    expect(captured.questItems).not.toContain("fortress_map");
    expect(captured.confiscatedQuestItems).toContain("fortress_map");
    expect(SCENE_BY_ID.a3b_kilns?.choices?.every((choice) => choice.unwritten)).toBe(
      true,
    );
    const silent = reduce(captured, { type: "choose", choiceId: "a3b_silent" });
    expect(silent.sceneId).toBe("a3b_kilns");
    expect(silent.inventory).toEqual({});
    expect(silent.confiscatedInventory).toEqual(pack);
  });

  it("keeps confiscation after save/reload and does not apply it twice", () => {
    const captured = reduce(playToA3(), { type: "choose", choiceId: "a3b" });
    const loaded = parseSave(JSON.stringify(serialize(captured)));
    expect(loaded?.state.sceneId).toBe("a3b_kilns");
    expect(loaded?.state.inventory).toEqual({});
    expect(loaded?.state.confiscatedInventory).toEqual(
      captured.confiscatedInventory,
    );
    expect(
      loaded?.state.questItems.filter((id) => id === "brenor_clasp"),
    ).toHaveLength(1);
    expect(loaded?.state.confiscatedQuestItems).toEqual(
      captured.confiscatedQuestItems,
    );
    const resumed = revealLinearContinuations(loaded!.state);
    expect(resumed.confiscatedInventory).toEqual(captured.confiscatedInventory);
    expect(resumed.appliedEnter.filter((id) => id === "a3b_kilns")).toHaveLength(
      1,
    );
  });

  it("still reads a v3 save that has no confiscation fields", () => {
    const a3 = playToA3();
    const { confiscatedInventory: _pack, confiscatedQuestItems: _papers, ...legacy } =
      serialize(a3).state;
    void _pack;
    void _papers;
    const raw = JSON.stringify({
      version: 3,
      contentVersion: "2026-11-09-a2-kilns",
      savedAt: "2026-11-09T00:00:00.000Z",
      state: legacy,
    });
    const loaded = parseSave(raw);
    expect(loaded?.state.sceneId).toBe("a3");
    expect(loaded?.state.confiscatedInventory).toEqual({});
    expect(loaded?.state.confiscatedQuestItems).toEqual([]);
    expect(occupiedSlots(loaded!.state.inventory)).toBe(6);
  });
});

describe("A2v two carts", () => {
  it("loads Deren on an empty second cart and arrives beside the first", () => {
    let state = revealLinearContinuations(createInitialState());
    state = reduce(state, { type: "choose", choiceId: "choose_a" });
    state = packItems(
      state,
      CATALOG.slice(0, 6).map((item) => item.id),
    );
    state = reduce(state, { type: "choose", choiceId: "a2" });
    const tracked = reduce(state, { type: "choose", choiceId: "a2c" });
    expect(paragraphsOf(tracked, "a2c")[0]).toContain("отзад е празна");
    expect(paragraphsOf(tracked, KILNS_SCENE_ID)).toEqual([
      KILNS_TEXT.shared,
      ...KILNS_TEXT.a2Track,
    ]);
    expect(KILNS_TEXT.a2Track[0]).toContain("спира до другата");
  });
});
