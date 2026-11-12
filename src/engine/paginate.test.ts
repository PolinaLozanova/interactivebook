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
  encounter: () => 48,
  encounterHeal: () => 160,
};

describe("reading stream", () => {
  it("keeps every manuscript paragraph in order", () => {
    const scene = SCENE_BY_ID.prologue;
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
    const original = SCENE_BY_ID.prologue?.paragraphs ?? [];
    original.forEach((paragraph, index) => {
      expect(reconstructText(pages, "prologue", index)).toBe(
        wordTokens(paragraph).join(" "),
      );
    });
  });

  it("keeps a scene heading with its first paragraph", () => {
    const tight: Measurer = {
      ...measure,
      heading: () => 40,
      paragraph: () => 90,
      fitWords: (_text, _drop, maxHeight) =>
        maxHeight < 90 ? { count: 0, height: 0 } : { count: 12, height: 90 },
    };
    const pages = paginate(
      [
        {
          id: "fill",
          kind: "paragraph",
          sceneId: "upper_road",
          index: 0,
          text: "fill",
          dropCap: false,
        },
        {
          id: "kilns:heading",
          kind: "heading",
          sceneId: "kilns",
          kicker: "При пещите",
        },
        {
          id: "kilns:p:0",
          kind: "paragraph",
          sceneId: "kilns",
          index: 0,
          text: "Между дърветата се показва първата въглищарска пещ.",
          dropCap: true,
        },
      ],
      200,
      tight,
    );
    const headingPage = pages.findIndex((page) =>
      page.blocks.some((block) => block.kind === "heading"),
    );
    expect(headingPage).toBeGreaterThanOrEqual(0);
    expect(pages[headingPage]?.blocks.map((block) => block.kind)).toContain(
      "paragraph",
    );
    expect(pages[headingPage]?.blocks.at(-1)?.kind).not.toBe("heading");
  });

  it("keeps the choice prompt on the same page as the buttons", () => {
    const tight: Measurer = {
      ...measure,
      paragraph: (text) => (text === "Как ще постъпиш?" ? 30 : 100),
      choices: () => 120,
    };
    const pages = paginate(
      [
        {
          id: "fill",
          kind: "paragraph",
          sceneId: "kilns",
          index: 0,
          text: "fill",
          dropCap: false,
        },
        {
          id: "prompt",
          kind: "paragraph",
          sceneId: "kilns",
          index: 1,
          text: "Как ще постъпиш?",
          dropCap: false,
        },
        {
          id: "kilns:choices",
          kind: "choices",
          sceneId: "kilns",
        },
      ],
      200,
      tight,
    );
    const choicePage = pages.find((page) =>
      page.blocks.some((block) => block.kind === "choices"),
    );
    expect(choicePage?.blocks.map((block) => block.kind)).toEqual([
      "paragraph",
      "choices",
    ]);
    expect(
      choicePage?.blocks.some(
        (block) => block.kind === "paragraph" && block.text === "Как ще постъпиш?",
      ),
    ).toBe(true);
  });

  it("keeps a tall pending choice list with its prompt", () => {
    const tight: Measurer = {
      ...measure,
      paragraph: (text) => (text === "Как ще постъпиш?" ? 30 : 80),
      choices: () => 190,
    };
    const pages = paginate(
      [
        {
          id: "fill",
          kind: "paragraph",
          sceneId: "b1",
          index: 0,
          text: "fill",
          dropCap: false,
        },
        {
          id: "prompt",
          kind: "paragraph",
          sceneId: "b1",
          index: 1,
          text: "Как ще постъпиш?",
          dropCap: false,
        },
        {
          id: "b1:choices",
          kind: "choices",
          sceneId: "b1",
        },
      ],
      200,
      tight,
    );
    const choicePage = pages.find((page) =>
      page.blocks.some((block) => block.kind === "choices"),
    );
    expect(choicePage?.blocks.map((block) => block.kind)).toEqual([
      "paragraph",
      "choices",
    ]);
  });

  it("lets later story continue on the same page as a used hut-care log", () => {
    const pages = paginate(
      [
        {
          id: "a1c:encounterHeal",
          kind: "encounterHeal",
          sceneId: "a1c",
        },
        {
          id: "upper_road:heading",
          kind: "heading",
          sceneId: "upper_road",
          kicker: "По горния път",
        },
        {
          id: "upper_road:p:0",
          kind: "paragraph",
          sceneId: "upper_road",
          index: 0,
          text: "Пътеката от хижата се вие между дърветата.",
          dropCap: true,
        },
      ],
      520,
      measure,
    );
    expect(pages[0]?.blocks.map((block) => block.kind)).toEqual([
      "encounterHeal",
      "heading",
      "paragraph",
    ]);
  });

  it("breaks a paragraph at a sentence end instead of mid-clause", () => {
    const first =
      "Преди да продължиш, запиши избраните шест предмета в инвентара си.";
    const second =
      "Можеш да променяш избора, докато си в склада. При потвърждаване раницата трябва да показва шест заети и две свободни места.";
    const pages = paginate(
      [
        {
          id: "fill",
          kind: "paragraph",
          sceneId: "fill",
          index: 0,
          text: Array.from({ length: 16 }, () => "дума").join(" "),
          dropCap: false,
        },
        {
          id: "a_equipment:p:1",
          kind: "paragraph",
          sceneId: "a_equipment",
          index: 1,
          text: `${first} ${second}`,
          dropCap: false,
        },
      ],
      120,
      measure,
    );
    const joined = pages
      .flatMap((page) => page.blocks)
      .filter((block) => block.kind === "paragraph" && block.sceneId === "a_equipment")
      .map((block) => block.text ?? "")
      .join(" | ");
    expect(joined).not.toContain("шест | предмета");
    expect(reconstructText(pages, "a_equipment", 1)).toBe(
      wordTokens(`${first} ${second}`).join(" "),
    );
    const firstPage = pages.find((page) =>
      page.blocks.some(
        (block) =>
          block.kind === "paragraph" &&
          block.sceneId === "a_equipment" &&
          (block.text ?? "").includes("Преди да продължиш"),
      ),
    );
    const fragment =
      firstPage?.blocks.find(
        (block) =>
          block.kind === "paragraph" && block.sceneId === "a_equipment",
      )?.text ?? "";
    if (fragment !== wordTokens(`${first} ${second}`).join(" ")) {
      expect(fragment.endsWith("си.")).toBe(true);
    }
  });

  it("does not leave a short stump after a choice list", () => {
    const a3aStart =
      "Камъкът свършва при първия завой. В пръстта под боровете отново личат две успоредни бразди. Следваш ги нагоре, покрай пънове и купчини отсечени клони. Когато склонът най-сетне полягва, усещаш мириса на въглища.";
    const tight: Measurer = {
      ...measure,
      paragraph: (text) =>
        text === "Как ще постъпиш?" ? 28 : Math.max(24, Math.ceil(text.length / 18) * 24),
      fitWords: (text, _drop, maxHeight) => {
        const tokens = wordTokens(text);
        const line = 24;
        const perLine = 2;
        const maxLines = Math.max(1, Math.floor(maxHeight / line));
        const count = Math.min(tokens.length, maxLines * perLine);
        return { count, height: Math.ceil(Math.max(count, 1) / perLine) * line };
      },
      choices: () => 140,
    };
    const pages = paginate(
      [
        {
          id: "a3:p:2",
          kind: "paragraph",
          sceneId: "a3",
          index: 2,
          text: "Коловозите изтъняват там, където калта отстъпва пред камъка.",
          dropCap: false,
        },
        {
          id: "a3:p:3",
          kind: "paragraph",
          sceneId: "a3",
          index: 3,
          text: "Как ще постъпиш?",
          dropCap: false,
        },
        {
          id: "a3:choices",
          kind: "choices",
          sceneId: "a3",
        },
        {
          id: "a3a:p:0",
          kind: "paragraph",
          sceneId: "a3a",
          index: 0,
          text: a3aStart,
          dropCap: false,
        },
      ],
      260,
      tight,
    );
    const choicePage = pages.find((page) =>
      page.blocks.some((block) => block.kind === "choices"),
    );
    const stump = choicePage?.blocks.find(
      (block) =>
        block.kind === "paragraph" &&
        block.sceneId === "a3a" &&
        (block.text ?? "").startsWith("Камъкът свършва"),
    );
    expect(stump).toBeUndefined();
    expect(reconstructText(pages, "a3a", 0)).toBe(wordTokens(a3aStart).join(" "));
    const startPage = pages.find((page) =>
      page.blocks.some(
        (block) =>
          block.kind === "paragraph" &&
          block.sceneId === "a3a" &&
          (block.text ?? "").startsWith("Камъкът свършва"),
      ),
    );
    expect(startPage?.blocks[0]?.kind).not.toBe("choices");
    expect((startPage?.blocks[0] as { text?: string })?.text).toContain(
      "при първия завой",
    );
  });

  it("lets the answer continue on the same page as the choices", () => {
    let state = createInitialState();
    state = reduce(state, { type: "choose", choiceId: "choose_c" });
    const pages = paginate(buildStream(state), 520, measure);
    const choiceIndex = pages.findIndex((page) =>
      page.blocks.some((block) => block.kind === "choices"),
    );
    const answerIndex = pages.findIndex((page) =>
      page.blocks.some(
        (block) =>
          block.kind === "paragraph" && block.sceneId === "c_briefing",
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
          sceneId: "prologue",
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
    for (const choiceId of ["choose_a", "choose_b", "choose_c"] as const) {
      let state = createInitialState();
      state = reduce(state, { type: "choose", choiceId });
      const pages = paginate(buildStream(state), 400, measure);
      const equipmentIndex = pages.findIndex((page) =>
        page.blocks.some((block) => block.kind === "equipment"),
      );
      const rulesIndex = pages.findIndex((page) =>
        page.blocks.some(
          (block) =>
            block.kind === "paragraph" &&
            (block.sceneId === "a_equipment" ||
              block.sceneId === "b_equipment" ||
              block.sceneId === "c_equipment"),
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
    state = reduce(state, { type: "choose", choiceId: "choose_a" });
    const afterChoice = paginate(buildStream(state), 400, measure);
    expect(
      afterChoice.some((page) =>
        page.blocks.some(
          (block) =>
            block.kind === "paragraph" && block.sceneId === "a_briefing",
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
      "antidote",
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
    const arrivalIndex = afterPack.findIndex((page) =>
      page.blocks.some((block) => block.sceneId === "a_arrival"),
    );
    expect(equipmentIndex).toBeGreaterThanOrEqual(0);
    expect(arrivalIndex).toBeGreaterThanOrEqual(equipmentIndex);
    expect(nextIndex(equipmentIndex, afterPack, true)).toBeGreaterThan(
      snapIndex(equipmentIndex, afterPack, true),
    );
  });

  it("turns from a packed page like any other spread", () => {
    const pages = [
      {
        blocks: [
          { id: "eq", kind: "equipment" as const, sceneId: "a_equipment" },
        ],
      },
      {
        blocks: [
          {
            id: "d",
            kind: "paragraph" as const,
            sceneId: "a_arrival",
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
            sceneId: "a1",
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
