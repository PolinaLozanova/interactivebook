import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import {
  KILNS_SCENE_ID,
  KILNS_TEXT,
  hasHeardDerenGlovesStory,
  kilnsAppearance,
  kilnsParagraphs,
} from "@/content/kilns";
import { reduce } from "./game";
import { buildStream } from "./reading";
import { createInitialState } from "./state";

function faces(...dice: number[]) {
  let index = 0;
  return () => ((dice[index++] ?? 1) - 0.5) / 6;
}

function packItems(state: ReturnType<typeof createInitialState>, ids: string[]) {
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

function expectGlovesBlock(
  state: ReturnType<typeof createInitialState>,
  variant: "first" | "note" | "deren",
) {
  const chosen =
    variant === "note"
      ? KILNS_TEXT.appearNote
      : variant === "deren"
        ? KILNS_TEXT.appearDeren
        : KILNS_TEXT.appearFirst;
  const lines = kilnsParagraphs(state);
  const scene = paragraphsOf(state, KILNS_SCENE_ID);
  expect(scene).toEqual(lines);
  expect(kilnsAppearance(state)).toBe(chosen);
  expect(
    lines.flatMap((line) =>
      [KILNS_TEXT.appearFirst, KILNS_TEXT.appearNote, KILNS_TEXT.appearDeren]
        .filter((appearance) => line.startsWith(appearance)),
    ),
  ).toEqual([chosen]);
  const opening = state.visited.includes("a2_listen")
    ? KILNS_TEXT.openingAfterCart
    : KILNS_TEXT.opening;
  expect(lines.filter((line) => line === opening)).toHaveLength(1);
  expect(lines.filter((line) => line === KILNS_TEXT.order)).toHaveLength(1);
  expect(lines.filter((line) => line === KILNS_TEXT.nod)).toHaveLength(1);
  expect(lines).toContain(KILNS_TEXT.afterNod[0]);
  expect(lines).not.toContain(
    "Спомняш си бележката, която намери у пратеника.",
  );
  expect(lines.join("\n")).not.toContain("Калиан още не е чувал");
  expect(lines.join("\n")).not.toContain("Поява според");
}

function playPacked(choice: "choose_a" | "choose_b", items = CATALOG.slice(0, 6).map((item) => item.id)) {
  let state = legacyRouteFixture(choice);
  return packItems(state, items);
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

function openB1a(die: number, items?: string[]) {
  const arrival = playPacked("choose_b", items);
  let state = { ...arrival, sceneId: "b1", visited: [...arrival.visited, "b1"] };
  state = reduce(state, { type: "choose", choiceId: "b1a" });
  state = reduce(state, { type: "encounterDeren", random: faces(die) });
  return reduce(state, { type: "encounterBegin" });
}

function killGuard(state: ReturnType<typeof createInitialState>) {
  let next = state;
  if (next.encounter && !next.encounter.combatStarted) {
    next = reduce(next, { type: "encounterBegin" });
  }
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
    random: faces(6, 1),
  });
}

describe("kilns first appearance of the gloves man", () => {
  it("uses the note variant after B2a victory", () => {
    let state = playPacked("choose_b");
    state = { ...state, sceneId: "b2", visited: [...state.visited, "b2"] };
    state = reduce(state, { type: "choose", choiceId: "b2a" });
    state = winFight(state);
    state = reduce(state, { type: "encounterReveal" });
    state = reduce(state, { type: "choose", choiceId: "b2a_kilns" });
    expect(state.questItems).toContain("mill_envoy_note");
    expectGlovesBlock(state, "note");
  });

  it("uses the first presentation after B2b wait", () => {
    let state = playPacked("choose_b");
    state = { ...state, sceneId: "b2", visited: [...state.visited, "b2"] };
    state = reduce(state, { type: "choose", choiceId: "b2b" });
    state = reduce(state, { type: "encounterDeren", random: faces(6) });
    state = reduce(state, { type: "choose", choiceId: "b2b_wait" });
    expect(state.questItems).not.toContain("mill_envoy_note");
    expectGlovesBlock(state, "first");
  });

  it("uses the first presentation after following the oat cart", () => {
    let state = playPacked("choose_b");
    state = reduce(state, { type: "choose", choiceId: "b1" });
    state = reduce(state, { type: "choose", choiceId: "b1b_follow_cart" });
    expect(state.questItems).not.toContain("mill_envoy_note");
    expect(hasHeardDerenGlovesStory(state)).toBe(false);
    expectGlovesBlock(state, "first");
    expect(kilnsParagraphs(state)).not.toContain(KILNS_TEXT.a1[0]);
  });

  it("uses the first presentation on A3a", () => {
    let state = playPacked("choose_a");
    state = reduce(state, { type: "choose", choiceId: "a3" });
    state = reduce(state, { type: "choose", choiceId: "a3a" });
    expect(hasHeardDerenGlovesStory(state)).toBe(false);
    expectGlovesBlock(state, "first");
  });

  it("uses the note variant after B1a victory without a saved bag", () => {
    let state = winFight(openB1a(2));
    state = reduce(state, { type: "encounterReveal" });
    expect(state.flags).not.toContain("mill_bag_saved");
    expect(state.questItems).toContain("mill_envoy_note");
    expectGlovesBlock(state, "note");
  });

  it("uses the note variant after B1a victory with a saved bag", () => {
    const items = [
      "herbal_kit",
      "signal_flare",
      "smoke_vial",
      "fire_mix",
      "rope_hook",
      "lockpicks",
    ];
    let state = openB1a(1, items);
    state = strike(state, [3, 1], "smoke_vial");
    state = winFight(state);
    state = reduce(state, { type: "encounterReveal" });
    expect(state.flags).toContain("mill_bag_saved");
    expect(state.questItems).toContain("mill_envoy_note");
    expectGlovesBlock(state, "note");
  });

  it("uses Deren's account after the talk through the slit, not merely because the A2 path was taken", () => {
    const a2 = reduce(playPacked("choose_a"), { type: "choose", choiceId: "a2" });
    const slit = reduce(a2, { type: "choose", choiceId: "a2_slit" });
    expect(hasHeardDerenGlovesStory(slit)).toBe(true);
    expectGlovesBlock(slit, "deren");
    expect(kilnsParagraphs(slit)).toContain(KILNS_TEXT.a2Slit[0]);
    expect(kilnsParagraphs(slit)).not.toContain("Дерен се навежда към теб, преди да се оттегли между дърветата.");

    const tracked = reduce(a2, { type: "choose", choiceId: "a2_listen" });
    expect(hasHeardDerenGlovesStory(tracked)).toBe(false);
    expectGlovesBlock(tracked, "first");
  });

  it("uses Deren's account after A1 even if he later dies", () => {
    let state = reduce(playPacked("choose_a"), { type: "choose", choiceId: "a1" });
    state = reduce(state, { type: "choose", choiceId: "a1a" });
    state = reduce(state, { type: "choose", choiceId: "a1a_ditch" });
    state = reduce(state, { type: "encounterDeren", random: faces(1) });
    state = reduce(state, { type: "encounterBegin" });
    state = killGuard(state);
    state = killGuard(state);
    state = killGuard(state);
    state = killGuard(state);
    state = reduce(state, { type: "encounterReveal" });
    expect(state.flags).toContain("deren_dead");
    expect(hasHeardDerenGlovesStory(state)).toBe(true);
    expectGlovesBlock(state, "deren");
    expect(kilnsParagraphs(state)).not.toContain("Дерен се навежда към теб, преди да се оттегли между дърветата.");
  });
});
