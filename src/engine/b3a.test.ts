import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import { applyCast } from "@/content/cast";
import { CATALOG, GEAR_CONFISCATED_FLAG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { occupiedSlots } from "./inventory";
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

describe("B3a mill capture", () => {
  it("offers the hatch escape beside published B3b", () => {
    const choices = SCENE_BY_ID.b3?.choices ?? [];
    expect(choices.map((choice) => choice.id)).toEqual(["b3a", "b3b"]);
    expect(applyCast(choices.find((choice) => choice.id === "b3a")?.label ?? "")).toBe(
      "Ще се измъкнеш през люка, преди Севар да се върне.",
    );
    expect(choices.find((choice) => choice.id === "b3a")?.unwritten).toBe(false);
    expect(choices.find((choice) => choice.id === "b3b")?.unwritten).toBe(false);
  });

  it("captures at the hatch, wakes as a prisoner, and confiscates gear once", () => {
    const before = playToB3();
    const pack = { ...before.inventory };
    const captured = reduce(before, { type: "choose", choiceId: "b3a" });

    expect(captured.sceneId).toBe("b3a_kilns");
    expect(captured.visited).toEqual(
      expect.arrayContaining(["b3", "b3a", "b3a_kilns"]),
    );
    expect(captured.visited).not.toContain("kilns");
    expect(captured.encounter).toBeNull();

    expect(paragraphsOf(captured, "b3a").join(" ")).toContain(
      "Промушваш раницата през люка",
    );
    expect(paragraphsOf(captured, "b3a").join(" ")).toContain(
      "После всичко угасва.",
    );
    expect(paragraphsOf(captured, "b3a_kilns").join(" ")).toContain(
      "Свестяваш се на под от утъпкана пръст.",
    );
    expect(paragraphsOf(captured, "b3a_kilns").join(" ")).toContain(
      "В раницата му имаше писмо от началника на Варден.",
    );
    expect(paragraphsOf(captured, "b3a_kilns").join(" ")).toContain("Пред писаря се представил като Калиан.");
    expect(paragraphsOf(captured, "b3a_kilns").join(" ")).not.toContain(
      "бели ръкавици",
    );

    expect(occupiedSlots(captured.inventory)).toBe(0);
    expect(captured.confiscatedInventory).toEqual(pack);
    expect(captured.flags).toContain(GEAR_CONFISCATED_FLAG);
    expect(captured.questItems).toContain("brenor_clasp");
    expect(captured.questItems).not.toContain("fortress_map");
    expect(captured.questItems).not.toContain("cooperation_order");
    expect(captured.confiscatedQuestItems).toEqual(
      expect.arrayContaining(["fortress_map", "cooperation_order"]),
    );
    expect(captured.questItems).not.toContain("mill_envoy_note");
    expect(captured.health).toBe(before.health);
  });

  it("keeps confiscation after save/reload and does not apply it twice", () => {
    const captured = reduce(playToB3(), { type: "choose", choiceId: "b3a" });
    const loaded = parseSave(JSON.stringify(serialize(captured)));
    expect(loaded?.state.sceneId).toBe("b3a_kilns");
    expect(loaded?.state.inventory).toEqual({});
    expect(loaded?.state.confiscatedInventory).toEqual(
      captured.confiscatedInventory,
    );
    expect(loaded?.state.confiscatedQuestItems).toEqual(
      captured.confiscatedQuestItems,
    );
    const resumed = revealLinearContinuations(loaded!.state);
    expect(resumed.confiscatedInventory).toEqual(captured.confiscatedInventory);
    expect(resumed.appliedEnter.filter((id) => id === "b3a_kilns")).toHaveLength(
      1,
    );
  });

  it("drops a legacy chase encounter from an old B3a save", () => {
    const mid = reduce(playToB3(), { type: "choose", choiceId: "b3a" });
    const raw = serialize(mid);
    const withLegacyEncounter = {
      ...raw,
      contentVersion: "2026-11-17-b3a",
      state: {
        ...raw.state,
        sceneId: "b3a",
        visited: mid.visited.filter((id) => id !== "b3a_kilns"),
        appliedEnter: mid.appliedEnter.filter((id) => id !== "b3a_kilns"),
        inventory: { herbal_kit: 1 },
        confiscatedInventory: {},
        confiscatedQuestItems: [],
        flags: mid.flags.filter((flag) => flag !== GEAR_CONFISCATED_FLAG),
        questItems: ["brenor_clasp", "fortress_map", "cooperation_order"],
        encounter: {
          id: "b3a",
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
    expect(loaded?.state.sceneId).toBe("b3a");
    expect(loaded?.state.encounter).toBeNull();
    const resumed = revealLinearContinuations(loaded!.state);
    expect(resumed.sceneId).toBe("b3a_kilns");
    expect(resumed.flags).toContain(GEAR_CONFISCATED_FLAG);
    expect(occupiedSlots(resumed.inventory)).toBe(0);
  });
});
