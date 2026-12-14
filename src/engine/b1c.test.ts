import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import { applyCast } from "@/content/cast";
import { KILNS_MILL_OPENING, KILNS_SCENE_ID, KILNS_TEXT, kilnsParagraphs } from "@/content/kilns";
import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { reduce } from "./game";
import { paginate, type Measurer } from "./paginate";
import { buildStream } from "./reading";
import { createInitialState } from "./state";
import { wordTokens } from "./words";

const measure: Measurer = {
  heading: () => 48,
  paragraph: (text) => Math.max(24, Math.ceil(text.length / 40) * 24),
  fitWords: (text, _drop, maxHeight) => {
    const tokens = wordTokens(text);
    const line = 24;
    const perLine = 8;
    const maxLines = Math.max(1, Math.floor(maxHeight / line));
    const count = Math.min(tokens.length, maxLines * perLine);
    return { count, height: Math.ceil(count / perLine) * line };
  },
  inlineArt: () => 120,
  choices: () => 160,
  equipment: () => 240,
  encounter: () => 48,
  encounterHeal: () => 160,
};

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
  let state = legacyRouteFixture("choose_b");
  state = packItems(state, items);
  return { ...state, sceneId: "b1", visited: [...state.visited, "b1"] };
}

describe("B1c to the kilns", () => {
  it("rides the upper road from the mill tree and uses the first gloves appearance", () => {
    const state = reduce(playToB1(), { type: "choose", choiceId: "b1c" });
    expect(state.sceneId).toBe(KILNS_SCENE_ID);
    expect(state.visited).toContain("b1c");
    expect(state.visited).toContain(KILNS_SCENE_ID);
    expect(state.visited).not.toContain("b1a");
    expect(state.visited).not.toContain("b1b");
    expect(state.questItems).not.toContain("mill_envoy_note");
    expect(state.questItems).not.toContain("mill_receipt");
    expect(state.questItems).not.toContain("mill_waybill");
    expect(state.questItems).not.toContain("mill_orven_order");
    expect(paragraphsOf(state, "b1c")).toEqual(SCENE_BY_ID.b1c?.paragraphs?.map(applyCast));
    expect(paragraphsOf(state, KILNS_SCENE_ID)).toEqual(kilnsParagraphs(state));
    expect(kilnsParagraphs(state)).toContain(KILNS_TEXT.appearFirst);
    expect(kilnsParagraphs(state)).not.toContain(KILNS_TEXT.appearNote);
    expect(kilnsParagraphs(state)).not.toContain(KILNS_TEXT.appearDeren);
    expect(kilnsParagraphs(state)).not.toContain(KILNS_TEXT.a1[0]);
    expect(paragraphsOf(state, "b1").join("\n")).toContain("Само Севар е още там");
    expect([...paragraphsOf(state, "b1c"), ...kilnsParagraphs(state)].join("\n"))
      .not.toContain("Севар");
    expect(allParagraphs(state).join("\n")).not.toContain("Дерен");
    expect(allParagraphs(state).join("\n")).not.toContain("Б1в");
    expect(allParagraphs(state).join("\n")).not.toContain("Какво този път не дава");
    expect(SCENE_BY_ID.kilns?.choices?.every((choice) => !choice.unwritten)).toBe(
      true,
    );
  });

  it("keeps mill travel before the courtyard and does not split How from the kiln choices", () => {
    const state = reduce(playToB1(), { type: "choose", choiceId: "b1c" });
    const stream = buildStream(state);
    const travel = stream.findIndex(
      (block) =>
        block.kind === "paragraph" &&
        block.sceneId === "b1c" &&
        "text" in block &&
        block.text.startsWith("Оставяш Илина"),
    );
    const lastTravel = stream.reduce(
      (found, block, index) =>
        block.kind === "paragraph" && block.sceneId === "b1c" ? index : found,
      -1,
    );
    const opening = stream.findIndex(
      (block) =>
        block.kind === "paragraph" &&
        block.sceneId === KILNS_SCENE_ID &&
        "text" in block &&
        block.text === KILNS_TEXT.opening,
    );
    expect(travel).toBeGreaterThanOrEqual(0);
    expect(lastTravel).toBeGreaterThan(travel);
    expect(stream[lastTravel + 1]).toMatchObject({ kind: "sceneDivider", sceneId: KILNS_SCENE_ID });
    expect(stream[lastTravel + 2]).toMatchObject({ kind: "paragraph", text: KILNS_MILL_OPENING });
    expect(opening).toBe(lastTravel + 3);
    expect(
      stream.some(
        (block, index) =>
          block.kind === "heading" && block.sceneId === "b1c" && index > lastTravel,
      ),
    ).toBe(false);
    const pages = paginate(stream, 520, measure);
    const howPage = pages.findIndex((page) =>
      page.blocks.some(
        (block) =>
          block.kind === "paragraph" &&
          "text" in block &&
          block.text === KILNS_TEXT.how,
      ),
    );
    expect(howPage).toBeGreaterThanOrEqual(0);
    expect(
      pages[howPage]?.blocks.some((block) => block.kind === "choices"),
    ).toBe(true);
  });
});
