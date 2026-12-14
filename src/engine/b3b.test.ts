import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import { applyCast } from "@/content/cast";
import { KILNS_TEXT, KILNS_SCENE_ID } from "@/content/kilns";
import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import { buildStream, revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";

function packItems(
  state: ReturnType<typeof createInitialState>,
  ids: string[],
) {
  let next = state;
  for (const id of ids) {
    next = reduce(next, { type: "draft", itemId: id, delta: 1 });
  }
  return reduce(next, { type: "confirmLoadout" });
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

function playToB3(items = CATALOG.slice(0, 6).map((item) => item.id)) {
  let state = legacyRouteFixture("choose_b");
  state = packItems(state, items);
  // Resume the retired route as an existing save would.
  const entered = reduce(state, { type: "choose", choiceId: "b3" });
  return { ...entered, sceneId: "b3", visited: [...entered.visited.slice(0, -1), "b3"] };
}

describe("B3b Orven order", () => {
  it("offers the order take beside published B3a", () => {
    const choices = SCENE_BY_ID.b3?.choices ?? [];
    expect(choices.map((choice) => choice.id)).toEqual(["b3a", "b3b"]);
    expect(applyCast(choices.find((choice) => choice.id === "b3b")?.label ?? "")).toBe(
      "Ще потърсиш нареждането от Орвен в стаята.",
    );
    expect(choices.find((choice) => choice.id === "b3b")?.unwritten).toBe(false);
    expect(choices.find((choice) => choice.id === "b3b")?.diary).toContain(
      "Взех нареждането",
    );
  });

  it("takes the order once, exits by the main door, and reaches the courtyard with first gloves", () => {
    const before = playToB3();
    const inventory = { ...before.inventory };
    const health = before.health;
    const atKilns = reduce(before, { type: "choose", choiceId: "b3b" });

    expect(atKilns.encounter).toBeNull();
    expect(atKilns.sceneId).toBe(KILNS_SCENE_ID);
    expect(atKilns.visited).toEqual(
      expect.arrayContaining(["b3", "b3b", KILNS_SCENE_ID]),
    );
    expect(atKilns.visited).not.toContain("b3a");
    expect(atKilns.visited).not.toContain("b3a_kilns");

    expect(paragraphsOf(atKilns, "b3b").join(" ")).toContain(
      "Изчакваш стъпките на Севар да се отдалечат",
    );
    expect(paragraphsOf(atKilns, "b3b").join(" ")).toContain(
      "войниците поемат товаренето и превоза",
    );
    expect(paragraphsOf(atKilns, "b3b").join(" ")).toContain(
      "документите за доставките вече трябва да се подготвят в мелницата",
    );
    expect(paragraphsOf(atKilns, "b3b").join(" ")).toContain(
      "Къде го карат, чу от мъжа с кожената шапка",
    );
    expect(paragraphsOf(atKilns, "b3b").join(" ")).toContain(
      "главната врата",
    );
    expect(paragraphsOf(atKilns, "b3b").join(" ")).not.toContain("Хвърли един зар");
    expect(paragraphsOf(atKilns, "b3b").join(" ")).not.toContain("люка");

    expect(atKilns.questItems).toContain("mill_orven_order");
    expect(atKilns.questItems).not.toContain("mill_envoy_note");
    expect(atKilns.appliedEnter.filter((id) => id === "b3b")).toHaveLength(1);
    expect(atKilns.inventory).toEqual(inventory);
    expect(atKilns.health).toBe(health);

    const joined = paragraphsOf(atKilns, KILNS_SCENE_ID).join(" ");
    expect(joined).toContain(KILNS_TEXT.appearFirst);
    expect(joined).not.toContain(KILNS_TEXT.appearNote);
    expect(joined).not.toContain(KILNS_TEXT.appearDeren);
  });

  it("keeps the order after save/reload without duplicating it", () => {
    const atKilns = reduce(playToB3(), { type: "choose", choiceId: "b3b" });
    const loaded = parseSave(JSON.stringify(serialize(atKilns)));
    expect(loaded?.state.sceneId).toBe(KILNS_SCENE_ID);
    expect(loaded?.state.questItems.filter((id) => id === "mill_orven_order")).toHaveLength(
      1,
    );
    const resumed = revealLinearContinuations(loaded!.state);
    expect(resumed.questItems.filter((id) => id === "mill_orven_order")).toHaveLength(
      1,
    );
    expect(resumed.appliedEnter.filter((id) => id === "b3b")).toHaveLength(1);
  });

  it("drops a legacy die encounter and grants the order on old B3b saves", () => {
    const mid = reduce(playToB3(), { type: "choose", choiceId: "b3b" });
    const raw = serialize(mid);
    const withLegacyEncounter = {
      ...raw,
      contentVersion: "2026-11-18-b3b",
      state: {
        ...raw.state,
        sceneId: "b3b",
        visited: mid.visited.filter((id) => id !== KILNS_SCENE_ID),
        appliedEnter: mid.appliedEnter.filter((id) => id !== "b3b"),
        questItems: mid.questItems.filter((id) => id !== "mill_orven_order"),
        encounter: {
          id: "b3b",
          branch: "hold",
          derenStatus: "original",
          derenTreated: false,
          clothAid: false,
          careOffered: [],
          careUsed: [],
          combatStarted: false,
          round: 1,
          phase: "combat",
          selectedTarget: null,
          lastResolvedRound: 0,
          lastRound: null,
          rounds: [],
          aftermathRevealed: false,
          guards: {
            g1: {
              hp: 8,
              maxHp: 8,
              skill: 4,
              active: true,
              held: false,
              trapped: false,
            },
            g2: {
              hp: 0,
              maxHp: 0,
              skill: 0,
              active: false,
              held: false,
              trapped: false,
            },
          },
        },
      },
    };
    const loaded = parseSave(JSON.stringify(withLegacyEncounter));
    expect(loaded?.state.sceneId).toBe("b3b");
    expect(loaded?.state.encounter).toBeNull();
    expect(loaded?.state.questItems).toContain("mill_orven_order");
    const resumed = revealLinearContinuations(loaded!.state);
    expect(resumed.sceneId).toBe(KILNS_SCENE_ID);
    expect(resumed.questItems.filter((id) => id === "mill_orven_order")).toHaveLength(
      1,
    );
  });
});
