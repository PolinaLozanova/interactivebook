import { describe, expect, it } from "vitest";
import { encounterOpenLabel } from "@/content/combat";
import { B3B_TEXT } from "@/content/b3b";
import { KILNS_SCENE_ID } from "@/content/kilns";
import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import { needsDerenCheck } from "./encounter";
import { reduce } from "./game";
import { buildStream, revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";

function faces(...dice: number[]) {
  let index = 0;
  return () => ((dice[index++] ?? 1) - 0.5) / 6;
}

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
  let state = revealLinearContinuations(createInitialState());
  state = reduce(state, { type: "choose", choiceId: "choose_b" });
  state = packItems(state, items);
  return reduce(state, { type: "choose", choiceId: "b3" });
}

function openB3b(items = CATALOG.slice(0, 6).map((item) => item.id)) {
  return reduce(playToB3(items), { type: "choose", choiceId: "b3b" });
}

describe("B3b Orven order", () => {
  it("activates B3b as a published choice beside B3a", () => {
    const choices = SCENE_BY_ID.b3?.choices ?? [];
    expect(choices.map((choice) => choice.id)).toEqual(["b3a", "b3b"]);
    expect(choices.find((choice) => choice.id === "b3a")?.unwritten).toBe(false);
    expect(choices.find((choice) => choice.id === "b3b")?.unwritten).toBe(false);
  });

  it("fails the take on 1-3 and reaches kilns without the order", () => {
    let state = openB3b();
    expect(state.encounter?.id).toBe("b3b");
    expect(encounterOpenLabel(state.encounter!)).toBe(UI.toRoll);
    expect(needsDerenCheck(state.encounter!)).toBe(true);
    expect(paragraphsOf(state, "b3b")).toContain(B3B_TEXT.throwInstruction);
    expect(paragraphsOf(state, "b3b")).toEqual(
      expect.arrayContaining(SCENE_BY_ID.b3b?.paragraphs ?? []),
    );

    state = reduce(state, { type: "encounterDeren", random: faces(2) });
    expect(state.encounter?.derenRoll).toBe(2);
    expect(state.encounter?.branch).toBe("quiet");
    expect(state.encounter?.combatStarted).toBe(false);
    expect(needsDerenCheck(state.encounter!)).toBe(true);
    expect(paragraphsOf(state, "b3b")).toEqual(
      expect.arrayContaining([...B3B_TEXT.low]),
    );
    expect(paragraphsOf(state, "b3b")).not.toContain(B3B_TEXT.high[0]);

    state = reduce(state, { type: "encounterBegin" });
    expect(state.sceneId).toBe(KILNS_SCENE_ID);
    expect(state.visited).toContain(KILNS_SCENE_ID);
    expect(state.questItems).not.toContain("mill_orven_order");
    expect(state.questItems).not.toContain("mill_envoy_note");
  });

  it("takes the order on 4-6 and reaches kilns with it", () => {
    let state = openB3b();
    state = reduce(state, { type: "encounterDeren", random: faces(5) });
    expect(state.encounter?.derenRoll).toBe(5);
    expect(state.encounter?.branch).toBe("quiet");
    expect(needsDerenCheck(state.encounter!)).toBe(true);
    expect(paragraphsOf(state, "b3b")).toEqual(
      expect.arrayContaining([...B3B_TEXT.high]),
    );
    expect(paragraphsOf(state, "b3b")).not.toContain(B3B_TEXT.low[0]);

    state = reduce(state, { type: "encounterBegin" });
    expect(state.sceneId).toBe(KILNS_SCENE_ID);
    expect(state.visited).toContain(KILNS_SCENE_ID);
    expect(state.questItems).toContain("mill_orven_order");
    expect(state.questItems).not.toContain("mill_envoy_note");
  });
});
