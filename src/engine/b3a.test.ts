import { describe, expect, it } from "vitest";
import { encounterOpenLabel } from "@/content/combat";
import { B3A_TEXT } from "@/content/b3a";
import { KILNS_SCENE_ID, KILNS_TEXT, kilnsParagraphs } from "@/content/kilns";
import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import {
  b3aShowChaseChoices,
  hutCareOffered,
  needsDerenCheck,
} from "./encounter";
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

function allParagraphs(state: ReturnType<typeof createInitialState>) {
  return buildStream(state)
    .filter((block) => block.kind === "paragraph" && "text" in block)
    .map((block) => ("text" in block ? block.text : ""));
}

function playToB3(items = CATALOG.slice(0, 6).map((item) => item.id)) {
  let state = revealLinearContinuations(createInitialState());
  state = reduce(state, { type: "choose", choiceId: "choose_b" });
  state = packItems(state, items);
  return reduce(state, { type: "choose", choiceId: "b3" });
}

function openB3a(items = CATALOG.slice(0, 6).map((item) => item.id)) {
  return reduce(playToB3(items), { type: "choose", choiceId: "b3a" });
}

function strike(
  state: ReturnType<typeof createInitialState>,
  dice: number[],
) {
  let next = state;
  if (
    next.encounter &&
    next.encounter.phase === "combat" &&
    next.encounter.lastResolvedRound === next.encounter.round
  ) {
    next = reduce(next, { type: "encounterAdvance" });
  }
  next = reduce(next, { type: "encounterSelect", guardId: "g1" });
  return reduce(next, {
    type: "encounterResolve",
    random: faces(...dice),
  });
}

function winFight(state: ReturnType<typeof createInitialState>) {
  let next = state;
  for (let step = 0; step < 8; step += 1) {
    if (!next.encounter || next.encounter.phase !== "combat") break;
    next = strike(next, [6, 1]);
  }
  return next;
}

describe("B3a chase the envoy", () => {
  it("activates B3a and keeps B3b and B3c unpublished", () => {
    const choices = SCENE_BY_ID.b3?.choices ?? [];
    expect(choices.map((choice) => choice.id)).toEqual(["b3a", "b3b", "b3c"]);
    expect(choices.find((choice) => choice.id === "b3a")?.unwritten).toBe(false);
    expect(choices.find((choice) => choice.id === "b3b")?.unwritten).toBe(true);
    expect(choices.find((choice) => choice.id === "b3c")?.unwritten).toBe(true);
  });

  it("loses him on 1-3 and reaches kilns without the gloves note", () => {
    let state = openB3a();
    expect(state.encounter?.id).toBe("b3a");
    expect(encounterOpenLabel(state.encounter!)).toBe(UI.toRoll);
    expect(paragraphsOf(state, "b3a")).toContain(B3A_TEXT.throwInstruction);
    expect(paragraphsOf(state, "b3a")).toEqual(
      expect.arrayContaining(SCENE_BY_ID.b3a?.paragraphs ?? []),
    );

    state = reduce(state, { type: "encounterDeren", random: faces(2) });
    expect(b3aShowChaseChoices(state)).toBe(false);
    expect(needsDerenCheck(state.encounter!)).toBe(true);
    expect(paragraphsOf(state, "b3a")).toEqual(
      expect.arrayContaining([...B3A_TEXT.low]),
    );
    expect(paragraphsOf(state, "b3a")).not.toContain(B3A_TEXT.high[0]);
    expect(paragraphsOf(state, "b3a")).not.toContain(B3A_TEXT.how);

    state = reduce(state, { type: "encounterBegin" });
    expect(state.encounter?.phase).toBe("victory");
    expect(state.questItems).not.toContain("mill_envoy_note");
    expect(state.visited).toContain(KILNS_SCENE_ID);
    expect(kilnsParagraphs(state)).toContain(KILNS_TEXT.appearFirst);
    expect(kilnsParagraphs(state)).not.toContain(KILNS_TEXT.appearNote);
    expect(allParagraphs(state).join("\n")).not.toContain("Илина");
    expect(allParagraphs(state).join("\n")).not.toContain("Дерен");
  });

  it("keeps him on 4-6, then follow reaches kilns without the note", () => {
    let state = openB3a();
    state = reduce(state, { type: "encounterDeren", random: faces(5) });
    expect(b3aShowChaseChoices(state)).toBe(true);
    expect(needsDerenCheck(state.encounter!)).toBe(false);
    expect(
      buildStream(state).some(
        (block) => block.kind === "choices" && block.sceneId === "b3a",
      ),
    ).toBe(true);
    const chasing = paragraphsOf(state, "b3a");
    expect(chasing).toEqual(expect.arrayContaining([...B3A_TEXT.high]));
    expect(chasing).toContain(B3A_TEXT.how);
    expect(chasing).not.toContain(B3A_TEXT.low[0]);
    expect(chasing).not.toContain(B3A_TEXT.catch[0]);

    const followed = reduce(state, { type: "choose", choiceId: "b3a_follow" });
    expect(followed.encounter?.phase).toBe("victory");
    expect(followed.questItems).not.toContain("mill_envoy_note");
    expect(paragraphsOf(followed, "b3a")).toEqual(
      expect.arrayContaining([...B3A_TEXT.follow]),
    );
    expect(followed.visited).toContain(KILNS_SCENE_ID);
    expect(kilnsParagraphs(followed)).toContain(KILNS_TEXT.appearFirst);
    expect(kilnsParagraphs(followed)).not.toContain(KILNS_TEXT.appearNote);
    expect(allParagraphs(followed).join("\n")).not.toContain("Илина");
    expect(allParagraphs(followed).join("\n")).not.toContain("Дерен");
  });

  it("catches him on 4-6, wins the note, then reaches kilns with the note appearance", () => {
    let state = openB3a();
    state = reduce(state, { type: "encounterDeren", random: faces(4) });
    state = reduce(state, { type: "choose", choiceId: "b3a_catch" });
    expect(state.encounter?.branch).toBe("hold");
    expect(state.encounter?.combatStarted).toBe(true);
    expect(paragraphsOf(state, "b3a")).toEqual(
      expect.arrayContaining([...B3A_TEXT.catch]),
    );

    state = winFight(state);
    state = reduce(state, { type: "encounterReveal" });
    expect(state.questItems).toContain("mill_envoy_note");
    expect(state.questItems).not.toContain("mill_waybill");
    expect(state.questItems).not.toContain("mill_orven_order");
    expect(paragraphsOf(state, "b3a")).toEqual(
      expect.arrayContaining([
        ...B3A_TEXT.afterDown,
        B3A_TEXT.note,
        ...B3A_TEXT.toKilns,
      ]),
    );
    expect(state.visited).toContain(KILNS_SCENE_ID);
    expect(kilnsParagraphs(state)).toContain(KILNS_TEXT.appearNote);
    expect(kilnsParagraphs(state)).not.toContain(KILNS_TEXT.appearFirst);
    expect(allParagraphs(state).join("\n")).not.toContain("Илина");
    expect(allParagraphs(state).join("\n")).not.toContain("Дерен");
  });

  it("ends on the road on defeat and does not continue to kilns", () => {
    let state = openB3a();
    state = reduce(state, { type: "encounterDeren", random: faces(6) });
    state = reduce(state, { type: "choose", choiceId: "b3a_catch" });
    state = { ...state, health: 3 };
    state = strike(state, [1, 6]);
    expect(state.encounter?.phase).toBe("defeat");
    state = reduce(state, { type: "encounterReveal" });
    expect(paragraphsOf(state, "b3a")).toContain(B3A_TEXT.defeat);
    expect(state.visited).not.toContain(KILNS_SCENE_ID);
    expect(state.questItems).not.toContain("mill_envoy_note");
  });

  it("offers herbal care after a win when hurt and the kit is packed", () => {
    const items = [
      "herbal_kit",
      "trail_food",
      "smoke_vial",
      "fire_mix",
      "rope_hook",
      "lockpicks",
    ];
    let state = openB3a(items);
    state = reduce(state, { type: "encounterDeren", random: faces(6) });
    state = reduce(state, { type: "choose", choiceId: "b3a_catch" });
    state = { ...state, health: state.maxHealth - 4 };
    state = winFight(state);
    state = reduce(state, { type: "encounterReveal" });
    expect(state.questItems).toContain("mill_envoy_note");
    expect(hutCareOffered(state)).toContain("herbal");
    expect(state.encounter?.careOffered).toContain("herbal");
  });
});
