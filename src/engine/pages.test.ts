import { describe, expect, it } from "vitest";
import { applyCast } from "@/content/cast";
import { SCENE_BY_ID } from "@/content/scenes";
import { beatPages } from "./beats";
import { reduce } from "./game";
import { legacyRouteFixture } from "./legacy_route_fixture";
import { indexForCursor, pageContainsCursor, reconstructText } from "./pages";
import { readPrologue } from "./prologue_fixture";
import { buildStream, cursorAfterFork } from "./reading";
import { createInitialState } from "./state";
import { wordTokens } from "./words";

describe("the pages of the story", () => {
  it("keeps every manuscript paragraph in order", () => {
    const texts = buildStream(createInitialState())
      .flatMap((block) => (block.kind === "paragraph" ? [block.text] : []));
    expect(texts).toEqual(SCENE_BY_ID.prologue?.paragraphs?.map(applyCast));
  });

  it("does not drop or reorder the words of a paragraph", () => {
    const pages = beatPages(buildStream(createInitialState()), 220);
    (SCENE_BY_ID.prologue?.paragraphs ?? []).forEach((paragraph, index) => {
      expect(reconstructText(pages, "prologue", index)).toBe(wordTokens(applyCast(paragraph)).join(" "));
    });
  });

  it("keeps the prologue and the packing in one stream", () => {
    const stream = buildStream(readPrologue());
    expect(stream.filter((block) => block.kind === "choices").map((block) => block.sceneId)).toEqual(["prologue", "prologue_rider", "prologue_apron"]);
    expect(stream.filter((block) => block.kind === "equipment")).toHaveLength(1);
    for (const room of [120, 220, 360, 520]) {
      const pages = beatPages(stream, room);
      expect(pages.every((page) => page.blocks.length > 0)).toBe(true);
      expect(reconstructText(pages, "prologue_rider", 8)).toBe("Вътре има бронзова закопчалка за плащ.");
      expect(reconstructText(pages, "prologue_news", 36)).toBe("Мъжът издъхва. Ръката му се отпуска в твоята.");
    }
  });

  it("puts the rules of packing before the picker, and the road after it", () => {
    let state = legacyRouteFixture("choose_a");
    const before = beatPages(buildStream(state), 400);
    const picker = before.findIndex((page) => page.blocks.some((block) => block.kind === "equipment"));
    const rules = before.findIndex((page) =>
      page.blocks.some((block) => block.kind === "paragraph" && block.sceneId === "a_equipment"));
    expect(rules).toBeGreaterThanOrEqual(0);
    expect(picker).toBeGreaterThan(rules);
    for (const itemId of ["herbal_kit", "antidote", "smoke_vial", "fire_mix", "rope_hook", "lockpicks"] as const) {
      state = reduce(state, { type: "draft", itemId, delta: 1 });
    }
    const after = beatPages(buildStream(reduce(state, { type: "confirmLoadout" })), 400);
    expect(after.findIndex((page) => page.blocks.some((block) => block.sceneId === "a_arrival")))
      .toBeGreaterThan(after.findIndex((page) => page.blocks.some((block) => block.kind === "equipment")));
  });

  it("finds the same words after the screen changes", () => {
    const stream = buildStream(createInitialState());
    const short = beatPages(stream, 120);
    const tall = beatPages(stream, 480);
    for (const pages of [short, tall]) {
      expect(pageContainsCursor(pages[indexForCursor(pages, "prologue", "p:4", 3)]!, "prologue", "p:4", 3)).toBe(true);
    }
    expect(reconstructText(short, "prologue", 4)).toBe(reconstructText(tall, "prologue", 4));
  });

  it("does not move the reader after a small answer", () => {
    expect(cursorAfterFork("c1b", "c1b")).toBeNull();
  });
});
