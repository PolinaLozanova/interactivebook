import { describe, expect, it } from "vitest";
import { B1A_TEXT } from "@/content/b1a";
import { KILNS_SCENE_ID, KILNS_TEXT, kilnsParagraphs } from "@/content/kilns";
import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { canUseB1aSmoke } from "./encounter";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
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

function playToB1(items = CATALOG.slice(0, 6).map((item) => item.id)) {
  let state = revealLinearContinuations(createInitialState());
  state = reduce(state, { type: "choose", choiceId: "choose_b" });
  state = packItems(state, items);
  return reduce(state, { type: "choose", choiceId: "b1" });
}

function openB1a(die: number, items?: string[]) {
  let state = reduce(playToB1(items), { type: "choose", choiceId: "b1a" });
  state = reduce(state, { type: "encounterDeren", random: faces(die) });
  return reduce(state, { type: "encounterBegin" });
}

function strike(
  state: ReturnType<typeof createInitialState>,
  dice: number[],
  itemId?: "smoke_vial",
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
    itemId,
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

describe("B1a mill return", () => {
  it("keeps the horse line on mill arrival before B1/B2/B3", () => {
    expect(SCENE_BY_ID.a_arrival?.paragraphs[0]).toContain(
      "връзваш коня в заслон под билото",
    );
    expect(SCENE_BY_ID.a3?.paragraphs).toContain(
      "Конят ти е в заслона под билото. Ако се върнеш за него, каруцата ще се отдалечи още.",
    );
    expect(SCENE_BY_ID.b_arrival?.paragraphs.join("\n")).toContain(
      "Преди да влезеш в двора, слизаш от коня и го връзваш за едно дърво встрани от пътя.",
    );
  });

  it("activates B1a and B1b and leaves B1c unpublished", () => {
    const choices = SCENE_BY_ID.b1?.choices ?? [];
    expect(choices.find((choice) => choice.id === "b1a")?.unwritten).toBe(false);
    expect(choices.find((choice) => choice.id === "b1b")?.unwritten).toBe(false);
    expect(choices.find((choice) => choice.id === "b1c")?.unwritten).toBe(true);
  });

  it("wins on 4-6, keeps Sevar, grants all papers, then offers both exits", () => {
    let state = winFight(openB1a(6));
    expect(state.encounter?.branch).toBe("hold");
    state = reduce(state, { type: "encounterReveal" });
    const b1a = paragraphsOf(state, "b1a");
    expect(b1a).toContain(B1A_TEXT.rollHigh[0]);
    expect(b1a).toContain(B1A_TEXT.holdBag[0]);
    expect(b1a).toEqual(expect.arrayContaining([...B1A_TEXT.papersFound]));
    expect(b1a).toContain(B1A_TEXT.how);
    expect(b1a).not.toContain(B1A_TEXT.leaveYard);
    expect(state.questItems).toEqual(
      expect.arrayContaining([
        "mill_receipt",
        "mill_envoy_note",
        "mill_waybill",
        "mill_orven_order",
      ]),
    );
    expect(state.visited).not.toContain(KILNS_SCENE_ID);

    const asked = reduce(state, { type: "choose", choiceId: "b1a_ask" });
    expect(asked.flags).toContain("orven_sent_envoy");
    expect(paragraphsOf(asked, "b1a")).toEqual(
      expect.arrayContaining([...B1A_TEXT.sevarTalk, ...B1A_TEXT.toKilns]),
    );
    expect(asked.visited).toContain(KILNS_SCENE_ID);
    expect(kilnsParagraphs(asked)).toContain(KILNS_TEXT.appearNote);
    expect(kilnsParagraphs(asked)).not.toContain(KILNS_TEXT.appearFirst);
    expect(kilnsParagraphs(asked)).not.toContain(KILNS_TEXT.appearDeren);
    expect(
      allParagraphs(asked).filter((line) => line === KILNS_TEXT.opening),
    ).toHaveLength(1);
    expect(asked.visited).not.toContain("upper_road");

    const direct = reduce(state, { type: "choose", choiceId: "b1a_kilns" });
    expect(direct.flags).not.toContain("orven_sent_envoy");
    expect(paragraphsOf(direct, "b1a")).toContain(B1A_TEXT.leaveYard);
    expect(paragraphsOf(direct, "b1a")).not.toContain(B1A_TEXT.sevarTalk[0]);
    expect(direct.visited).toContain(KILNS_SCENE_ID);
  });

  it("saves the bag with the smoke vial on 1-3 and spends the vial", () => {
    const items = [
      "herbal_kit",
      "trail_food",
      "smoke_vial",
      "fire_mix",
      "rope_hook",
      "lockpicks",
    ];
    let state = openB1a(1, items);
    expect(state.encounter?.branch).toBe("flee");
    expect(canUseB1aSmoke(state)).toBe(true);
    const before = state.inventory.smoke_vial ?? 0;
    state = strike(state, [3, 1], "smoke_vial");
    expect(state.inventory.smoke_vial ?? 0).toBe(before - 1);
    expect(state.flags).toContain("mill_bag_saved");
    expect(canUseB1aSmoke(state)).toBe(false);
    state = winFight(state);
    state = reduce(state, { type: "encounterReveal" });
    expect(paragraphsOf(state, "b1a")).toEqual(
      expect.arrayContaining([...B1A_TEXT.smoke, ...B1A_TEXT.savedBag, ...B1A_TEXT.papersFound]),
    );
    expect(paragraphsOf(state, "b1a")).not.toContain(B1A_TEXT.how);
    expect(state.questItems).toEqual(
      expect.arrayContaining(["mill_waybill", "mill_orven_order"]),
    );
    expect(state.visited).toContain(KILNS_SCENE_ID);
    expect(state.flags).not.toContain("orven_sent_envoy");
  });

  it("lets Sevar keep the bag on 1-3 if Kalian attacks", () => {
    let state = winFight(openB1a(2));
    state = reduce(state, { type: "encounterReveal" });
    expect(paragraphsOf(state, "b1a")).toEqual(
      expect.arrayContaining([...B1A_TEXT.papersPartial, ...B1A_TEXT.toKilns]),
    );
    expect(state.questItems).toContain("mill_receipt");
    expect(state.questItems).toContain("mill_envoy_note");
    expect(state.questItems).not.toContain("mill_waybill");
    expect(state.questItems).not.toContain("mill_orven_order");
    expect(state.visited).toContain(KILNS_SCENE_ID);
    expect(paragraphsOf(state, "b1a")).not.toContain(B1A_TEXT.how);
  });

  it("ends at the mill on defeat after either roll", () => {
    for (const die of [6, 1] as const) {
      let state = openB1a(die);
      state = { ...state, health: 3 };
      state = strike(state, [1, 6]);
      const revealed = reduce(state, { type: "encounterReveal" });
      expect(revealed.encounter?.phase).toBe("defeat");
      expect(paragraphsOf(revealed, "b1a")).toContain(B1A_TEXT.defeat);
      expect(revealed.visited).not.toContain(KILNS_SCENE_ID);
      expect(revealed.questItems).not.toContain("mill_receipt");
    }
  });

  it("reloads the mill fight and keeps kiln choices unpublished", () => {
    let state = winFight(openB1a(6));
    state = reduce(state, { type: "encounterReveal" });
    const saved = parseSave(JSON.stringify(serialize(state)));
    expect(saved?.state.encounter?.id).toBe("b1a");
    expect(paragraphsOf(saved!.state, "b1a")).toEqual(paragraphsOf(state, "b1a"));
    const kilns = reduce(state, { type: "choose", choiceId: "b1a_kilns" });
    expect(
      SCENE_BY_ID.kilns?.choices?.every((choice) => choice.unwritten),
    ).toBe(true);
    expect(kilns.unwrittenChoice).toBeNull();
  });
});
