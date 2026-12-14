import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import { applyCast } from "@/content/cast";
import { encounterOpenLabel } from "@/content/combat";
import { B2A_TEXT } from "@/content/b2a";
import { B2B_TEXT } from "@/content/b2b";
import { KILNS_SCENE_ID, KILNS_TEXT, kilnsParagraphs } from "@/content/kilns";
import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import { b2bShowHideChoices, needsDerenCheck } from "./encounter";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import { buildStream } from "./reading";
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

function playToB2(items = CATALOG.slice(0, 6).map((item) => item.id)) {
  let state = legacyRouteFixture("choose_b");
  state = packItems(state, items);
  return { ...state, sceneId: "b2", visited: [...state.visited, "b2"] };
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

function openB2a() {
  return reduce(playToB2(), { type: "choose", choiceId: "b2a" });
}

describe("B2a open talk", () => {
  it("activates only B2a and B2b", () => {
    const choices = SCENE_BY_ID.b2?.choices ?? [];
    expect(choices.map((choice) => choice.id)).toEqual(["b2a", "b2b"]);
    expect(choices.every((choice) => choice.unwritten === false)).toBe(true);
  });

  it("fights without a die, grants only the gloves note, then offers both exits", () => {
    let state = openB2a();
    expect(state.encounter?.id).toBe("b2a");
    expect(state.encounter?.combatStarted).toBe(true);
    expect(state.encounter?.derenRoll).toBeUndefined();
    const intro = paragraphsOf(state, "b2a");
    expect(intro).toEqual(
      expect.arrayContaining((SCENE_BY_ID.b2a?.paragraphs ?? []).map(applyCast)),
    );
    expect(intro.join("\n")).not.toContain("Илина");
    expect(intro.join("\n")).not.toContain("люк");

    state = winFight(state);
    state = reduce(state, { type: "encounterReveal" });
    const after = paragraphsOf(state, "b2a");
    expect(after).toContain(B2A_TEXT.afterDown[0]);
    expect(after).toContain(B2A_TEXT.note);
    expect(after).toContain(B2A_TEXT.holdBag[0]);
    expect(after).toContain(B2A_TEXT.how);
    expect(after).not.toContain(B2A_TEXT.toKilns[0]);
    expect(state.questItems).toContain("mill_envoy_note");
    expect(state.questItems).not.toContain("mill_receipt");
    expect(state.questItems).not.toContain("mill_waybill");
    expect(state.questItems).not.toContain("mill_orven_order");
    expect(state.visited).not.toContain(KILNS_SCENE_ID);

    const asked = reduce(state, { type: "choose", choiceId: "b2a_ask" });
    expect(paragraphsOf(asked, "b2a")).toContain(
      "— Не знам кого чака. Човека при навеса не съм виждал. Пратеникът казваше само „при навеса“. Аз водя листовете. Не ходя там.",
    );
    expect(paragraphsOf(asked, "b2a")).toEqual(
      expect.arrayContaining([...B2A_TEXT.sevarTalk, ...B2A_TEXT.toKilns]),
    );
    expect(asked.visited).toContain(KILNS_SCENE_ID);
    expect(kilnsParagraphs(asked)).toContain(KILNS_TEXT.appearNote);
    expect(kilnsParagraphs(asked)).not.toContain(KILNS_TEXT.appearFirst);
    expect(
      allParagraphs(asked).filter((line) => line === KILNS_TEXT.opening),
    ).toHaveLength(1);
    expect(asked.visited).not.toContain("upper_road");
    expect(asked.visited).not.toContain("b1");

    const direct = reduce(state, { type: "choose", choiceId: "b2a_kilns" });
    expect(paragraphsOf(direct, "b2a")).toContain(B2A_TEXT.toKilns[0]);
    expect(paragraphsOf(direct, "b2a")).not.toContain(B2A_TEXT.sevarTalk[0]);
    expect(direct.visited).toContain(KILNS_SCENE_ID);
  });

  it("ends at the mill on defeat", () => {
    let state = openB2a();
    state = { ...state, health: 3 };
    state = strike(state, [1, 6]);
    expect(state.encounter?.phase).toBe("defeat");
    state = reduce(state, { type: "encounterReveal" });
    expect(paragraphsOf(state, "b2a")).toContain(B2A_TEXT.defeat);
    expect(state.visited).not.toContain(KILNS_SCENE_ID);
    expect(state.questItems).not.toContain("mill_envoy_note");
  });

  it("opens the new Sevar conversation when restoring a save after the old fight", () => {
    let state = winFight(openB2a());
    state = reduce(state, { type: "encounterReveal" });
    const restored = parseSave(JSON.stringify(serialize(state)));
    expect(restored?.state.sceneId).toBe("b2_sevar");
    expect(restored?.state.encounter).toBeNull();
    expect(restored?.state.questItems).not.toContain("mill_envoy_note");
  });
});

describe("B2b behind the door", () => {
  it("lets Sevar stay silent on 4-6, then wait without a fight or note", () => {
    let state = reduce(playToB2(), { type: "choose", choiceId: "b2b" });
    expect(state.encounter?.id).toBe("b2b");
    expect(encounterOpenLabel(state.encounter!)).toBe(UI.toRoll);
    expect(
      buildStream(state).some((block) => block.kind === "encounter"),
    ).toBe(true);
    expect(paragraphsOf(state, "b2b")).toContain(B2B_TEXT.throwInstruction);
    state = reduce(state, { type: "encounterDeren", random: faces(5) });
    expect(b2bShowHideChoices(state)).toBe(true);
    expect(needsDerenCheck(state.encounter!)).toBe(false);
    expect(
      buildStream(state).some((block) => block.kind === "encounter"),
    ).toBe(false);
    expect(
      buildStream(state).some(
        (block) => block.kind === "choices" && block.sceneId === "b2b",
      ),
    ).toBe(true);
    const listening = paragraphsOf(state, "b2b");
    expect(listening).toEqual(expect.arrayContaining([...B2B_TEXT.listen]));
    expect(listening).toContain(B2B_TEXT.how);
    expect(listening).not.toContain(B2B_TEXT.betray[0]);

    const waited = reduce(state, { type: "choose", choiceId: "b2b_wait" });
    expect(waited.encounter?.phase).toBe("victory");
    expect(waited.questItems).not.toContain("mill_envoy_note");
    expect(waited.questItems).not.toContain("mill_waybill");
    expect(paragraphsOf(waited, "b2b")).toEqual(
      expect.arrayContaining([
        ...B2B_TEXT.waitRoom,
        ...B2B_TEXT.waitTalk,
        ...B2B_TEXT.waitTravel,
      ]),
    );
    expect(waited.visited).toContain(KILNS_SCENE_ID);
    expect(kilnsParagraphs(waited)).toContain(`${KILNS_TEXT.appearFirst} ${KILNS_TEXT.millBagHandoff}`);
    expect(kilnsParagraphs(waited)).not.toContain(KILNS_TEXT.appearNote);
  });

  it("fights after entering on 4-6 and finds the note", () => {
    let state = reduce(playToB2(), { type: "choose", choiceId: "b2b" });
    state = reduce(state, { type: "encounterDeren", random: faces(4) });
    state = reduce(state, { type: "choose", choiceId: "b2b_enter" });
    expect(state.encounter?.branch).toBe("hold");
    expect(state.encounter?.combatStarted).toBe(true);
    expect(paragraphsOf(state, "b2b")).toEqual(
      expect.arrayContaining([...B2B_TEXT.enter]),
    );
    state = winFight(state);
    state = reduce(state, { type: "encounterReveal" });
    expect(state.questItems).toContain("mill_envoy_note");
    expect(state.questItems).not.toContain("mill_waybill");
    expect(paragraphsOf(state, "b2b")).toEqual(
      expect.arrayContaining([
        ...B2B_TEXT.afterEnter,
        B2B_TEXT.note,
        ...B2B_TEXT.holdBag,
        ...B2B_TEXT.toKilns,
      ]),
    );
    expect(state.visited).toContain(KILNS_SCENE_ID);
    expect(kilnsParagraphs(state)).toContain(KILNS_TEXT.appearNote);
  });

  it("fights without the sack numbers when Sevar betrays on 1-3", () => {
    let state = reduce(playToB2(), { type: "choose", choiceId: "b2b" });
    state = reduce(state, { type: "encounterDeren", random: faces(1) });
    expect(paragraphsOf(state, "b2b")).toEqual(
      expect.arrayContaining([...B2B_TEXT.betray]),
    );
    expect(paragraphsOf(state, "b2b").join("\n")).not.toContain(
      "Шест чувала стоят при пещите",
    );
    state = reduce(state, { type: "encounterBegin" });
    state = winFight(state);
    state = reduce(state, { type: "encounterReveal" });
    expect(state.questItems).toContain("mill_envoy_note");
    expect(paragraphsOf(state, "b2b")).toEqual(
      expect.arrayContaining([...B2B_TEXT.afterBetray, ...B2B_TEXT.betrayBag]),
    );
    expect(state.visited).toContain(KILNS_SCENE_ID);
  });
});
