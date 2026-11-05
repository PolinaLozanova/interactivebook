import { describe, expect, it } from "vitest";
import { SCENE_BY_ID } from "@/content/scenes";
import { createInitialState } from "./state";
import { reduce } from "./game";
import { buildStream } from "./reading";
import {
  isAtEnd,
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

  it("keeps choices on their own page", () => {
    let state = createInitialState();
    state = reduce(state, { type: "continue" });
    state = reduce(state, { type: "continue" });
    state = reduce(state, { type: "continue" });
    const pages = paginate(buildStream(state), 260, measure);
    const choicePages = pages.filter((page) =>
      page.blocks.some((block) => block.kind === "choices"),
    );
    expect(choicePages).toHaveLength(1);
    expect(choicePages[0]?.blocks.every((block) => block.kind === "choices")).toBe(
      true,
    );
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

  it("does not hide an equipment page beside the previous text spread", () => {
    const pages = [
      {
        blocks: [
          {
            id: "rules",
            kind: "paragraph" as const,
            sceneId: "fortress_equipment",
            index: 0,
            text: "rules",
            dropCap: false,
          },
        ],
      },
      {
        blocks: [
          {
            id: "pack",
            kind: "equipment" as const,
            sceneId: "fortress_equipment",
          },
        ],
      },
    ] satisfies Page[];
    expect(snapIndex(0, pages, true)).toBe(0);
    expect(isAtEnd(0, pages, true)).toBe(false);
    expect(snapIndex(1, pages, true)).toBe(1);
    expect(isAtEnd(1, pages, true)).toBe(true);
  });
});
