import { describe, expect, it } from "vitest";
import { SCENE_BY_ID } from "@/content/scenes";
import { createInitialState } from "./state";
import { reduce } from "./game";
import { buildStream } from "./reading";
import {
  isAtEnd,
  nextIndex,
  paginate,
  reconstructText,
  snapIndex,
  type Measurer,
  type Page,
} from "./paginate";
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
};

describe("reading stream", () => {
  it("keeps every manuscript paragraph in order", () => {
    const scene = SCENE_BY_ID.ch1_yard;
    const stream = buildStream(createInitialState());
    const texts = stream
      .filter((block) => block.kind === "paragraph")
      .map((block) => (block.kind === "paragraph" ? block.text : ""));
    expect(texts).toEqual(scene?.paragraphs);
  });
});

describe("pagination", () => {
  it("does not leave a one-word remainder on the facing page", () => {
    const packed = Array.from({ length: 24 }, () => "дума").join(" ");
    const leftover =
      "На картата началникът посочва място южно от моста после те изпраща в склада за да се подготвиш.";
    const pages = paginate(
      [
        {
          id: "p0",
          kind: "paragraph",
          sceneId: "route_c_last_words",
          index: 0,
          text: packed,
          dropCap: false,
        },
        {
          id: "p1",
          kind: "paragraph",
          sceneId: "route_c_briefing",
          index: 0,
          text: leftover,
          dropCap: false,
        },
      ],
      96,
      measure,
    );
    const lastPage = pages.at(-1);
    const lastWords = (lastPage?.blocks ?? [])
      .filter((block) => block.kind === "paragraph")
      .flatMap((block) => wordTokens(block.text ?? ""));
    expect(lastWords.length).toBeGreaterThan(8);
    expect(lastWords.join(" ")).toContain("подготвиш.");
    expect(reconstructText(pages, "route_c_briefing", 0)).toBe(
      wordTokens(leftover).join(" "),
    );
  });

  it("does not drop or reorder paragraph words", () => {
    const stream = buildStream(createInitialState());
    const pages = paginate(stream, 220, measure);
    const original = SCENE_BY_ID.ch1_yard?.paragraphs ?? [];
    original.forEach((paragraph, index) => {
      expect(reconstructText(pages, "ch1_yard", index)).toBe(
        wordTokens(paragraph).join(" "),
      );
    });
  });

  it("lets the answer continue on the same page as the choices", () => {
    let state = createInitialState();
    state = reduce(state, { type: "continue" });
    state = reduce(state, { type: "continue" });
    state = reduce(state, { type: "continue" });
    state = reduce(state, { type: "choose", choiceId: "ask_entry" });
    const pages = paginate(buildStream(state), 520, measure);
    const choiceIndex = pages.findIndex((page) =>
      page.blocks.some((block) => block.kind === "choices"),
    );
    const answerIndex = pages.findIndex((page) =>
      page.blocks.some(
        (block) =>
          block.kind === "paragraph" && block.sceneId === "route_c_last_words",
      ),
    );
    expect(choiceIndex).toBeGreaterThanOrEqual(0);
    expect(answerIndex).toBeGreaterThanOrEqual(choiceIndex);
    expect(pages[choiceIndex]?.blocks.some((block) => block.kind === "choices")).toBe(
      true,
    );
    for (let index = choiceIndex; index < answerIndex; index += 1) {
      expect(pages[index]?.blocks.length).toBeGreaterThan(0);
    }
  });

  it("treats the last even spread as the end so later scenes can unlock", () => {
    const pages = Array.from({ length: 6 }, () => ({
      blocks: [
        {
          id: "p",
          kind: "paragraph" as const,
          sceneId: "ch1_yard",
          index: 0,
          text: "text",
          dropCap: false,
        },
      ],
    })) satisfies Page[];
    const start = snapIndex(4, pages, true);
    expect(start).toBe(4);
    expect(isAtEnd(start, pages, true)).toBe(true);
    expect(isAtEnd(0, pages, true)).toBe(false);
  });

  it("keeps pack rules in the stream before the picker", () => {
    for (const choiceId of ["ask_where", "ask_who", "ask_entry"] as const) {
      let state = createInitialState();
      state = reduce(state, { type: "continue" });
      state = reduce(state, { type: "continue" });
      state = reduce(state, { type: "continue" });
      state = reduce(state, { type: "choose", choiceId });
      const pages = paginate(buildStream(state), 400, measure);
      const equipmentIndex = pages.findIndex((page) =>
        page.blocks.some((block) => block.kind === "equipment"),
      );
      const rulesIndex = pages.findIndex((page) =>
        page.blocks.some(
          (block) =>
            block.kind === "paragraph" &&
            block.sceneId === "fortress_equipment",
        ),
      );
      expect(rulesIndex).toBeGreaterThanOrEqual(0);
      expect(equipmentIndex).toBeGreaterThanOrEqual(rulesIndex);
      expect(pages[equipmentIndex]?.blocks.length).toBeGreaterThan(0);
      if (equipmentIndex > 0) {
        expect(pages[equipmentIndex - 1]?.blocks.length).toBeGreaterThan(0);
      }
    }
  });

  it("paginates the chosen route and destination in one pass", () => {
    let state = createInitialState();
    state = reduce(state, { type: "continue" });
    state = reduce(state, { type: "continue" });
    state = reduce(state, { type: "continue" });
    state = reduce(state, { type: "choose", choiceId: "ask_where" });
    const afterChoice = paginate(buildStream(state), 400, measure);
    expect(
      afterChoice.some((page) =>
        page.blocks.some(
          (block) =>
            block.kind === "paragraph" &&
            block.sceneId === "route_a_last_words",
        ),
      ),
    ).toBe(true);
    expect(
      afterChoice.some((page) =>
        page.blocks.some(
          (block) =>
            block.kind === "paragraph" && block.sceneId === "route_a_briefing",
        ),
      ),
    ).toBe(true);
    expect(
      afterChoice.some((page) =>
        page.blocks.some((block) => block.kind === "equipment"),
      ),
    ).toBe(true);

    for (const id of [
      "herbal_kit",
      "antivenom",
      "smoke_vial",
      "fire_mix",
      "rope_hook",
      "lockpicks",
    ] as const) {
      state = reduce(state, { type: "draft", itemId: id, delta: 1 });
    }
    state = reduce(state, { type: "confirmLoadout" });
    const afterPack = paginate(buildStream(state), 400, measure);
    const equipmentIndex = afterPack.findIndex((page) =>
      page.blocks.some((block) => block.kind === "equipment"),
    );
    const departIndex = afterPack.findIndex((page) =>
      page.blocks.some((block) => block.sceneId === "route_a_depart"),
    );
    const hutIndex = afterPack.findIndex((page) =>
      page.blocks.some((block) => block.sceneId === "route_a_hut"),
    );
    expect(equipmentIndex).toBeGreaterThanOrEqual(0);
    expect(departIndex).toBeGreaterThanOrEqual(equipmentIndex);
    expect(hutIndex).toBeGreaterThanOrEqual(departIndex);
    expect(nextIndex(equipmentIndex, afterPack, true)).toBeGreaterThan(
      snapIndex(equipmentIndex, afterPack, true),
    );
  });

  it("turns from a packed page like any other spread", () => {
    const pages = [
      {
        blocks: [
          { id: "eq", kind: "equipment" as const, sceneId: "fortress_equipment" },
        ],
      },
      {
        blocks: [
          {
            id: "d",
            kind: "paragraph" as const,
            sceneId: "route_a_depart",
            index: 0,
            text: "depart",
            dropCap: false,
          },
        ],
      },
      {
        blocks: [
          {
            id: "h",
            kind: "paragraph" as const,
            sceneId: "route_a_hut",
            index: 0,
            text: "hut",
            dropCap: false,
          },
        ],
      },
    ] satisfies Page[];
    expect(nextIndex(0, pages, true)).toBe(2);
  });
});
