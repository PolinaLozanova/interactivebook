import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import { applyCast } from "@/content/cast";
import { SCENE_BY_ID } from "@/content/scenes";
import { createInitialState } from "./state";
import { reduce } from "./game";
import { buildStream, cursorAfterFork, defaultCursor, revealLinearContinuations } from "./reading";
import {
  indexForCursor,
  isAtEnd,
  nextIndex,
  pageContainsCursor,
  paginate,
  prevIndex,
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
    expect(texts).toEqual(scene?.paragraphs?.map(applyCast));
  });
});

describe("pagination", () => {
  it("numbers the desktop opening leaf before the prologue and preserves the single-page layout", () => {
    const blocks = buildStream(createInitialState());
    const pages = paginate(blocks, 400, measure, { spread: true });
    expect(pages[0]?.blocks).toEqual([]);
    expect(pages[1]?.blocks[0]?.sceneId).toBe("prologue");
    const opening = defaultCursor("prologue");
    const cursor = indexForCursor(pages, opening.sceneId, opening.blockId, opening.word);
    expect(snapIndex(cursor, pages, true)).toBe(0);
    expect(nextIndex(0, pages, true)).toBe(2);
    expect(prevIndex(2, pages, true)).toBe(0);
    expect(paginate(blocks, 400, measure)[0]?.blocks[0]?.sceneId).toBe("prologue");
    expect(paginate(blocks, 180, measure, { spread: true })[0]?.fallbackScroll).toBe(true);
  });

  it("places the Under the Gap illustration after its choices as text grows", () => {
    const blocks = [
      { id: "c3:p:0", kind: "paragraph", sceneId: "c3", index: 0, text: "body", dropCap: false },
      { id: "c3:p:1", kind: "paragraph", sceneId: "c3", index: 1, text: "lead", dropCap: false },
      { id: "c3:p:2", kind: "paragraph", sceneId: "c3", index: 2, text: "Как ще постъпиш?", dropCap: false },
      { id: "c3:choices", kind: "choices", sceneId: "c3" },
      { id: "c3b:p:0", kind: "paragraph", sceneId: "c3b", index: 0, text: "next", dropCap: false },
    ] as const;
    for (const [bodyHeight, expectedChoicePage] of [[100, 0], [300, 1]] as const) {
      const pages = paginate([...blocks], 400, {
        ...measure,
        paragraph: (text) => text === "body" ? bodyHeight : text === "lead" ? 80 : 40,
        choices: () => 120,
      }, { spread: true });
      expect(pages[expectedChoicePage]?.blocks.some(({ id }) => id === "c3:choices")).toBe(true);
      expect(pages[expectedChoicePage + 1]?.blocks[0]?.id).toBe("c3:orven-keys-plate");
      expect(pages.flatMap(({ blocks }) => blocks).filter(({ id }) => id === "c3:orven-keys-plate")).toHaveLength(1);
    }
  });

  it("keeps the shared-scene divider with the opening paragraph when space runs out", () => {
    const pages = paginate([
      { id: "approach:p:0", kind: "paragraph", sceneId: "approach", index: 0,
        text: "x".repeat(320), dropCap: false },
      { id: "shared:scene-divider", kind: "sceneDivider", sceneId: "shared" },
      { id: "shared:p:0", kind: "paragraph", sceneId: "shared", index: 0,
        text: "The next scene begins here.", dropCap: false },
    ], 230, { ...measure, sceneDivider: () => 36 });

    expect(pages.map(({ blocks }) => blocks.map(({ kind }) => kind))).toEqual([
      ["paragraph"],
      ["sceneDivider", "paragraph"],
    ]);
  });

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
        wordTokens(applyCast(paragraph)).join(" "),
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

  it("moves the lead paragraph, prompt, and choices together", () => {
    const tight: Measurer = {
      ...measure,
      paragraph: (text) => {
        if (text === "Как ще постъпиш?") return 30;
        if (text === "Последен абзац преди избора.") return 40;
        return 100;
      },
      choices: () => 80,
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
          id: "lead",
          kind: "paragraph",
          sceneId: "kilns",
          index: 1,
          text: "Последен абзац преди избора.",
          dropCap: false,
        },
        {
          id: "prompt",
          kind: "paragraph",
          sceneId: "kilns",
          index: 2,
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
      "paragraph",
      "choices",
    ]);
    expect(choicePage?.blocks.some((block) => block.kind === "paragraph" && block.text === "fill")).toBe(
      false,
    );
    expect(
      choicePage?.blocks.some(
        (block) =>
          block.kind === "paragraph" &&
          block.text === "Последен абзац преди избора.",
      ),
    ).toBe(true);
  });

  it("keeps a tall pending choice list with its lead and prompt", () => {
    const tight: Measurer = {
      ...measure,
      paragraph: (text) => {
        if (text === "Как ще постъпиш?") return 30;
        if (text === "Последен абзац преди избора.") return 40;
        return 90;
      },
      choices: () => 100,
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
          id: "lead",
          kind: "paragraph",
          sceneId: "b1",
          index: 1,
          text: "Последен абзац преди избора.",
          dropCap: false,
        },
        {
          id: "prompt",
          kind: "paragraph",
          sceneId: "b1",
          index: 2,
          text: "Как ще постъпиш?",
          dropCap: false,
        },
        {
          id: "b1:choices",
          kind: "choices",
          sceneId: "b1",
        },
      ],
      220,
      tight,
    );
    const choicePage = pages.find((page) =>
      page.blocks.some((block) => block.kind === "choices"),
    );
    expect(choicePage?.blocks.map((block) => block.kind)).toEqual([
      "paragraph",
      "paragraph",
      "choices",
    ]);
    expect(choicePage?.blocks.some((block) => block.text === "fill")).toBe(false);
  });

  it("moves the full hut-care panel onto the next page when it cannot fit", () => {
    const pages = paginate(
      [
        { id: "a1a:p:0", kind: "paragraph", sceneId: "a1a", index: 0, text: "Дерен е ранен.", dropCap: false },
        { id: "a1a:encounterHeal", kind: "encounterHeal", sceneId: "a1a" },
      ],
      400,
      { ...measure, paragraph: () => 260, encounterHeal: () => 200 },
      { spread: true },
    );
    expect(pages.map((page) => page.blocks.map((block) => block.kind))).toEqual([
      ["paragraph"],
      ["encounterHeal"],
    ]);
    expect(pages.some((page) => page.fallbackScroll)).toBe(false);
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

  it("keeps the prologue and preparation in one stream without a route page", () => {
    const state = revealLinearContinuations(createInitialState());
    const stream = buildStream(state);
    expect(stream.filter((block) => block.kind === "choices")).toHaveLength(0);
    expect(stream.filter((block) => block.kind === "equipment")).toHaveLength(1);
    for (const spread of [false, true]) {
      const pages = paginate(stream, 520, measure, { spread });
      expect(pages.slice(spread ? 1 : 0).every((page) => page.blocks.length > 0)).toBe(true);
      expect(reconstructText(pages, "prologue", 12)).toBe("Вътре има бронзова закопчалка за плащ.");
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
      let state = legacyRouteFixture(choiceId);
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
    let state = legacyRouteFixture("choose_a");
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

  it("fills the right page when a fork ends on the left", () => {
    const pages = paginate(
      [
        {
          id: "a3:p:0",
          kind: "paragraph",
          sceneId: "a3",
          index: 0,
          text: "Коловозите свършват при камъка.",
          dropCap: false,
        },
        {
          id: "a3:p:1",
          kind: "paragraph",
          sceneId: "a3",
          index: 1,
          text: "Как ще постъпиш?",
          dropCap: false,
        },
        { id: "a3:choices", kind: "choices", sceneId: "a3" },
        {
          id: "a3a:p:0",
          kind: "paragraph",
          sceneId: "a3a",
          index: 0,
          text: "Камъкът свършва при първия завой.",
          dropCap: false,
        },
      ],
      400,
      measure,
      { spread: true },
    );
    expect(pages[0]?.blocks.some((block) => block.kind === "choices")).toBe(true);
    expect(pages[1]?.role).toBe("plate");
    expect(pages[1]?.blocks[0]?.kind).toBe("ornament");
    expect(pages[2]?.blocks[0]?.sceneId).toBe("a3a");
    expect(pages[2]?.blocks[0]?.sectionStart).toBe(true);
  });

  it("keeps a micro decision on the same page and does not insert a plate", () => {
    const pages = paginate(
      [
        {
          id: "b1a:p:8",
          kind: "paragraph",
          sceneId: "b1a",
          index: 8,
          text: "Севар още стои до шкафа.",
          dropCap: false,
        },
        {
          id: "b1a:p:9",
          kind: "paragraph",
          sceneId: "b1a",
          index: 9,
          text: "Как ще постъпиш?",
          dropCap: false,
        },
        { id: "b1a:choices", kind: "choices", sceneId: "b1a" },
        {
          id: "b1a:p:10",
          kind: "paragraph",
          sceneId: "b1a",
          index: 10,
          text: "Прибираш меча. Севар проследява движението ти.",
          dropCap: false,
        },
      ],
      520,
      measure,
      { spread: true },
    );
    const page = pages.find((entry) =>
      entry.blocks.some((block) => block.kind === "choices"),
    );
    expect(page?.blocks.some((block) => block.text?.includes("Севар проследява"))).toBe(
      true,
    );
    expect(pages.some((entry) => entry.role === "plate")).toBe(false);
  });

  it("moves a figure to the next page without splitting it", () => {
    const tight: Measurer = {
      ...measure,
      paragraph: () => 140,
      inlineArt: () => 160,
    };
    const pages = paginate(
      [
        {
          id: "prologue:p:0",
          kind: "paragraph",
          sceneId: "prologue",
          index: 0,
          text: "Дъждът е започнал преди разсъмване.",
          dropCap: true,
        },
        {
          id: "prologue:art",
          kind: "illustration",
          sceneId: "prologue",
          layout: "inline",
          alt: "Портата на Варден",
        },
      ],
      220,
      tight,
    );
    const artPage = pages.find((page) =>
      page.blocks.some((block) => block.kind === "illustration"),
    );
    expect(artPage?.blocks.filter((block) => block.kind === "illustration")).toHaveLength(
      1,
    );
    expect(artPage?.blocks[0]?.kind).toBe("illustration");
    expect(artPage?.blocks.some((block) => block.kind === "paragraph")).toBe(false);
    expect(pages[0]?.breakReason).toBe("figure moved");
  });

  it("rejects a one-line split", () => {
    const line = 24;
    const tight: Measurer = {
      ...measure,
      lineHeight: () => line,
      paragraph: (text) => Math.max(line, wordTokens(text).length * line),
      fitWords: (text, _drop, maxHeight) => {
        const tokens = wordTokens(text);
        const count = Math.min(tokens.length, Math.max(0, Math.floor(maxHeight / line)));
        return { count, height: count * line };
      },
    };
    const text = Array.from({ length: 8 }, (_, index) => `дума${index}`).join(" ");
    const pages = paginate(
      [
        {
          id: "prologue:p:0",
          kind: "paragraph",
          sceneId: "prologue",
          index: 0,
          text,
          dropCap: false,
        },
      ],
      line * 7,
      tight,
    );
    const counts = pages.flatMap((page) =>
      page.blocks
        .filter((block) => block.kind === "paragraph")
        .map((block) => wordTokens(block.text ?? "").length),
    );
    expect(counts.every((count) => count >= 2)).toBe(true);
    expect(reconstructText(pages, "prologue", 0)).toBe(text);
  });

  it("finds the same block id after the page height changes", () => {
    const stream = buildStream(createInitialState());
    const short = paginate(stream, 220, measure);
    const tall = paginate(stream, 480, measure);
    const sceneId = "prologue";
    const blockId = "p:4";
    const word = 3;
    const shortPage = short[indexForCursor(short, sceneId, blockId, word)];
    const tallPage = tall[indexForCursor(tall, sceneId, blockId, word)];
    expect(shortPage).toBeTruthy();
    expect(tallPage).toBeTruthy();
    expect(pageContainsCursor(shortPage!, sceneId, blockId, word)).toBe(true);
    expect(pageContainsCursor(tallPage!, sceneId, blockId, word)).toBe(true);
    expect(reconstructText(short, sceneId, 4)).toBe(reconstructText(tall, sceneId, 4));
  });

  it("keeps a short paragraph that still fits in the remaining lines", () => {
    const line = 24;
    const tight: Measurer = {
      ...measure,
      lineHeight: () => line,
      paragraph: (text) => (text === "кратък ред." ? line : line * 6),
      fitWords: (text, _drop, maxHeight) => {
        const tokens = wordTokens(text);
        const count = Math.min(tokens.length, Math.max(0, Math.floor(maxHeight / line)));
        return { count, height: count * line };
      },
    };
    const pages = paginate(
      [
        {
          id: "prologue:p:0",
          kind: "paragraph",
          sceneId: "prologue",
          index: 0,
          text: "дълъг абзац",
          dropCap: false,
        },
        {
          id: "prologue:p:1",
          kind: "paragraph",
          sceneId: "prologue",
          index: 1,
          text: "кратък ред.",
          dropCap: false,
        },
      ],
      line * 7,
      tight,
    );
    expect(pages[0]?.blocks.map((block) => block.text)).toEqual([
      "дълъг абзац",
      "кратък ред.",
    ]);
    expect(pages).toHaveLength(1);
  });

  it("keeps the lead paragraph on the same page as the prompt at every text size", () => {
    const filler = Array.from({ length: 48 }, () => "пълнеж").join(" ");
    const lead = Array.from({ length: 40 }, (_, index) => `дума${index}`).join(" ");
    const blocks = [
      {
        id: "a3:p:0",
        kind: "paragraph" as const,
        sceneId: "a3" as const,
        index: 0,
        text: filler,
        dropCap: false,
      },
      {
        id: "a3:p:1",
        kind: "paragraph" as const,
        sceneId: "a3" as const,
        index: 1,
        text: lead,
        dropCap: false,
      },
      {
        id: "a3:p:2",
        kind: "paragraph" as const,
        sceneId: "a3" as const,
        index: 2,
        text: "Как ще постъпиш?",
        dropCap: false,
      },
      { id: "a3:choices", kind: "choices" as const, sceneId: "a3" as const },
    ];
    for (const factor of [0.9, 1, 1.18]) {
      const pages = paginate(blocks, 400, scaledMeasure(factor), { spread: true });
      const choiceIndex = pages.findIndex((page) =>
        page.blocks.some((block) => block.kind === "choices"),
      );
      const page = pages[choiceIndex];
      const leadOnChoice = page?.blocks.some((block) => block.text === lead);
      const leadOnPrevious = pages[choiceIndex - 1]?.blocks.some(
        (block) => block.text === lead,
      );
      expect(leadOnChoice || leadOnPrevious).toBe(true);
      expect(page?.blocks.some((block) => block.text === "Как ще постъпиш?")).toBe(true);
      expect(page?.blocks.some((block) => block.text === filler)).toBe(false);
      assertDecisionPlacement(pages);
      expect(reconstructText(pages, "a3", 1)).toBe(lead);
    }
  });

  it("moves a decision group that starts on the right page onto the next left page", () => {
    const tight: Measurer = {
      ...measure,
      paragraph: (text) => {
        if (text === "full") return 400;
        if (text === "right") return 220;
        if (text === "Последен абзац преди избора.") return 80;
        if (text === "Как ще постъпиш?") return 30;
        return 48;
      },
      choices: () => 100,
    };
    const pages = paginate(
      [
        {
          id: "a3:p:0",
          kind: "paragraph",
          sceneId: "a3",
          index: 0,
          text: "full",
          dropCap: false,
        },
        {
          id: "a3:p:1",
          kind: "paragraph",
          sceneId: "a3",
          index: 1,
          text: "right",
          dropCap: false,
        },
        {
          id: "a3:p:2",
          kind: "paragraph",
          sceneId: "a3",
          index: 2,
          text: "Последен абзац преди избора.",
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
        { id: "a3:choices", kind: "choices", sceneId: "a3" },
      ],
      400,
      tight,
      { spread: true },
    );
    const choiceIndex = pages.findIndex((page) =>
      page.blocks.some((block) => block.kind === "choices"),
    );
    // Lead stays on the sparse right page; prompt + boxes open the next left page.
    expect(pages[1]?.blocks.map((block) => block.text ?? block.kind)).toEqual([
      "right",
      "Последен абзац преди избора.",
    ]);
    expect(choiceIndex % 2).toBe(0);
    expect(pages[choiceIndex]?.blocks.map((block) => block.text ?? block.kind)).toEqual([
      "Как ще постъпиш?",
      "choices",
    ]);
    expect(pages[choiceIndex + 1]?.role).toBe("plate");
    expect(pages[choiceIndex + 1]?.blocks[0]?.kind).toBe("ornament");
    assertDecisionPlacement(pages);
  });

  it("keeps a lead on the left page and the prompt with the boxes on the right", () => {
    const tight: Measurer = {
      ...measure,
      paragraph: (text) => {
        if (text === "body") return 300;
        if (text === "Последен абзац преди избора.") return 80;
        if (text === "Как ще постъпиш?") return 40;
        return 24;
      },
      choices: () => 120,
    };
    const pages = paginate(
      [
        {
          id: "a3:p:0",
          kind: "paragraph",
          sceneId: "a3",
          index: 0,
          text: "body",
          dropCap: false,
        },
        {
          id: "a3:p:1",
          kind: "paragraph",
          sceneId: "a3",
          index: 1,
          text: "Последен абзац преди избора.",
          dropCap: false,
        },
        {
          id: "a3:p:2",
          kind: "paragraph",
          sceneId: "a3",
          index: 2,
          text: "Как ще постъпиш?",
          dropCap: false,
        },
        { id: "a3:choices", kind: "choices", sceneId: "a3" },
      ],
      400,
      tight,
      { spread: true },
    );
    expect(pages[0]?.blocks.map((block) => block.text ?? block.kind)).toEqual([
      "body",
      "Последен абзац преди избора.",
    ]);
    expect(pages[1]?.blocks.map((block) => block.text ?? block.kind)).toEqual([
      "Как ще постъпиш?",
      "choices",
    ]);
    expect(pages.some((page) => page.role === "plate")).toBe(false);
    assertDecisionPlacement(pages);
  });

  it("moves a whole decision group onto the right page when the lead does not fit", () => {
    const tight: Measurer = {
      ...measure,
      paragraph: (text) => {
        if (text === "body") return 360;
        if (text === "Последен абзац преди избора.") return 80;
        if (text === "Как ще постъпиш?") return 40;
        return 24;
      },
      choices: () => 120,
    };
    const pages = paginate(
      [
        {
          id: "a3:p:0",
          kind: "paragraph",
          sceneId: "a3",
          index: 0,
          text: "body",
          dropCap: false,
        },
        {
          id: "a3:p:1",
          kind: "paragraph",
          sceneId: "a3",
          index: 1,
          text: "Последен абзац преди избора.",
          dropCap: false,
        },
        {
          id: "a3:p:2",
          kind: "paragraph",
          sceneId: "a3",
          index: 2,
          text: "Как ще постъпиш?",
          dropCap: false,
        },
        { id: "a3:choices", kind: "choices", sceneId: "a3" },
      ],
      400,
      tight,
      { spread: true },
    );
    expect(pages[0]?.blocks.map((block) => block.text)).toEqual(["body"]);
    expect(pages[1]?.blocks.map((block) => block.kind)).toEqual([
      "paragraph",
      "paragraph",
      "choices",
    ]);
    expect(pages.some((page) => page.role === "plate")).toBe(false);
  });

  it("spills a short right-page line left so the decision group fills the gap", () => {
    const tight: Measurer = {
      ...measure,
      paragraph: (text) => {
        if (text === "left-full") return 280;
        if (text === "— Отвори му.") return 100;
        if (text === "Орвен изважда ключ.") return 60;
        if (text === "Как ще постъпиш?") return 40;
        return 24;
      },
      choices: () => 200,
    };
    const pages = paginate(
      [
        {
          id: "kilns:p:0",
          kind: "paragraph",
          sceneId: "kilns",
          index: 0,
          text: "left-full",
          dropCap: false,
        },
        {
          id: "kilns:p:1",
          kind: "paragraph",
          sceneId: "kilns",
          index: 1,
          text: "— Отвори му.",
          dropCap: false,
        },
        {
          id: "kilns:p:2",
          kind: "paragraph",
          sceneId: "kilns",
          index: 2,
          text: "Орвен изважда ключ.",
          dropCap: false,
        },
        {
          id: "kilns:p:3",
          kind: "paragraph",
          sceneId: "kilns",
          index: 3,
          text: "Как ще постъпиш?",
          dropCap: false,
        },
        { id: "kilns:choices", kind: "choices", sceneId: "kilns" },
      ],
      400,
      tight,
      { spread: true },
    );
    const choicePage = pages.findIndex((page) =>
      page.blocks.some((block) => block.kind === "choices"),
    );
    expect(choicePage).toBeGreaterThanOrEqual(0);
    expect(pages[choicePage]?.blocks.map((block) => block.text ?? block.kind)).toEqual([
      "Орвен изважда ключ.",
      "Как ще постъпиш?",
      "choices",
    ]);
    expect(pages[choicePage]?.blocks.some((block) => block.text === "— Отвори му.")).toBe(
      false,
    );
    expect(pages.some((page) => page.blocks.some((block) => block.text === "— Отвори му."))).toBe(
      true,
    );
    assertDecisionPlacement(pages);
  });

  it("parks the kilns lead on a sparse right page before the prompt and boxes", () => {
    const tight: Measurer = {
      ...measure,
      paragraph: (text) => {
        if (text === "left-full") return 400;
        if (text === "— Отвори му.") return 120;
        if (text === "Орвен изважда ключ.") return 80;
        if (text === "Как ще постъпиш?") return 40;
        return 24;
      },
      choices: () => 220,
    };
    const pages = paginate(
      [
        {
          id: "kilns:p:0",
          kind: "paragraph",
          sceneId: "kilns",
          index: 0,
          text: "left-full",
          dropCap: false,
        },
        {
          id: "kilns:p:1",
          kind: "paragraph",
          sceneId: "kilns",
          index: 1,
          text: "— Отвори му.",
          dropCap: false,
        },
        {
          id: "kilns:p:2",
          kind: "paragraph",
          sceneId: "kilns",
          index: 2,
          text: "Орвен изважда ключ.",
          dropCap: false,
        },
        {
          id: "kilns:p:3",
          kind: "paragraph",
          sceneId: "kilns",
          index: 3,
          text: "Как ще постъпиш?",
          dropCap: false,
        },
        { id: "kilns:choices", kind: "choices", sceneId: "kilns" },
      ],
      400,
      tight,
      { spread: true },
    );
    expect(pages[0]?.blocks.map((block) => block.text)).toEqual(["left-full"]);
    expect(pages[1]?.blocks.map((block) => block.text ?? block.kind)).toEqual([
      "— Отвори му.",
      "Орвен изважда ключ.",
    ]);
    expect(pages[2]?.blocks.map((block) => block.text ?? block.kind)).toEqual([
      "Как ще постъпиш?",
      "choices",
    ]);
    assertDecisionPlacement(pages);
  });

  it("keeps the common prologue in order at every text size", () => {
    const stream = buildStream(revealLinearContinuations(createInitialState()));
    for (const factor of [0.9, 1, 1.18]) {
      for (const height of [420, 480, 520, 560, 614, 680]) {
        const pages = paginate(stream, height, scaledMeasure(factor), { spread: true });
        expect(pages.slice(1).every((page) => page.blocks.length > 0)).toBe(true);
        expect(reconstructText(pages, "prologue", 42)).toBe("Мъжът издъхва. Ръката му се отпуска в твоята.");
      }
    }
  });

  it("faces an unconfirmed equipment gate with a plate", () => {
    const pages = paginate(
      [
        {
          id: "a_equipment:p:0",
          kind: "paragraph",
          sceneId: "a_equipment",
          index: 0,
          text: "Преди да тръгнеш, избери какво да носиш.",
          dropCap: false,
        },
        {
          id: "a_equipment:equipment",
          kind: "equipment",
          sceneId: "a_equipment",
          gate: true,
        },
      ],
      520,
      measure,
      { spread: true },
    );
    const index = pages.findIndex((page) =>
      page.blocks.some((block) => block.kind === "equipment"),
    );
    expect(index % 2).toBe(0);
    expect(pages[index]?.blocks.some((block) => block.kind === "paragraph")).toBe(true);
    expect(pages[index + 1]?.role).toBe("plate");
    expect(pages[index + 1]?.blocks[0]?.kind).toBe("ornament");
  });

  it("moves the equipment lead and picker together onto the right page", () => {
    const tight: Measurer = {
      ...measure,
      paragraph: (text) => (text === "lead" ? 80 : 400),
      equipment: () => 200,
    };
    const pages = paginate(
      [
        {
          id: "a_equipment:p:0",
          kind: "paragraph",
          sceneId: "a_equipment",
          index: 0,
          text: "body",
          dropCap: false,
        },
        {
          id: "a_equipment:p:1",
          kind: "paragraph",
          sceneId: "a_equipment",
          index: 1,
          text: "lead",
          dropCap: false,
        },
        {
          id: "a_equipment:equipment",
          kind: "equipment",
          sceneId: "a_equipment",
          gate: true,
        },
      ],
      520,
      tight,
      { spread: true },
    );
    const index = pages.findIndex((page) =>
      page.blocks.some((block) => block.kind === "equipment"),
    );
    expect(index % 2).toBe(1);
    expect(pages[index]?.blocks.map((block) => block.text ?? block.kind)).toEqual([
      "lead",
      "equipment",
    ]);
    expect(pages.some((page) => page.role === "plate")).toBe(false);
  });

  it("does not plate equipment once the loadout is confirmed", () => {
    const pages = paginate(
      [
        {
          id: "a_equipment:p:0",
          kind: "paragraph",
          sceneId: "a_equipment",
          index: 0,
          text: "Преди да тръгнеш, избери какво да носиш.",
          dropCap: false,
        },
        {
          id: "a_equipment:equipment",
          kind: "equipment",
          sceneId: "a_equipment",
        },
        {
          id: "a_equipment:p:1",
          kind: "paragraph",
          sceneId: "a_equipment",
          index: 1,
          text: "Стягаш раницата и тръгваш.",
          dropCap: false,
        },
      ],
      520,
      measure,
      { spread: true },
    );
    const page = pages.find((entry) =>
      entry.blocks.some((block) => block.kind === "equipment"),
    );
    expect(page?.blocks.some((block) => block.text === "Стягаш раницата и тръгваш.")).toBe(
      true,
    );
    expect(pages.some((entry) => entry.role === "plate")).toBe(false);
  });

  it("keeps the following block id when a micro choice collapses", () => {
    expect(cursorAfterFork("b1a", "b1a_ask")).toBeNull();
    const blocks = [
      {
        id: "b1a:p:0",
        kind: "paragraph" as const,
        sceneId: "b1a" as const,
        index: 0,
        text: "Севар още стои до шкафа.",
        dropCap: false,
      },
      {
        id: "b1a:p:1",
        kind: "paragraph" as const,
        sceneId: "b1a" as const,
        index: 1,
        text: "Как ще постъпиш?",
        dropCap: false,
      },
      { id: "b1a:choices", kind: "choices" as const, sceneId: "b1a" as const },
      {
        id: "b1a:p:2",
        kind: "paragraph" as const,
        sceneId: "b1a" as const,
        index: 2,
        text: "Прибираш меча.",
        dropCap: false,
      },
    ];
    const sizing = (collapsed: boolean): Measurer => ({
      ...measure,
      paragraph: () => 36,
      choices: () => (collapsed ? 28 : 220),
    });
    const open = paginate(blocks, 320, sizing(false), { spread: true });
    const closed = paginate(blocks, 320, sizing(true), { spread: true });
    const follow = { sceneId: "b1a", blockId: "p:2", word: 0 };
    expect(
      pageContainsCursor(
        open[indexForCursor(open, follow.sceneId, follow.blockId, follow.word)]!,
        follow.sceneId,
        follow.blockId,
        follow.word,
      ),
    ).toBe(true);
    expect(
      pageContainsCursor(
        closed[indexForCursor(closed, follow.sceneId, follow.blockId, follow.word)]!,
        follow.sceneId,
        follow.blockId,
        follow.word,
      ),
    ).toBe(true);
    expect(indexForCursor(open, "b1a", "p:2", 0)).toBeGreaterThan(
      indexForCursor(open, "b1a", "choices", 0),
    );
    expect(indexForCursor(closed, "b1a", "p:2", 0)).toBe(
      indexForCursor(closed, "b1a", "choices", 0),
    );
    expect(open.filter((page) => page.flag)).toEqual([]);
    expect(closed.filter((page) => page.flag)).toEqual([]);
  });

  it("keeps a group that fits by 20px once the trailing gap is ignored", () => {
    const paragraph = (
      index: number,
      text: string,
    ): Page["blocks"][number] => ({
      id: `a3:p:${index}`,
      kind: "paragraph",
      sceneId: "a3",
      index,
      text,
      dropCap: false,
    });
    for (const factor of [0.9, 1, 1.18]) {
      const leadH = Math.round(36 * factor);
      const promptH = Math.round(22 * factor);
      const choiceH = Math.round(90 * factor);
      const pageHeight = Math.round(480 * factor);
      const spare = 20;
      const gap = 32;
      const bodyH = pageHeight - leadH - promptH - choiceH - spare;
      let after = 0;
      const spaced: Measurer = {
        ...measure,
        lineHeight: () => 16,
        paragraph: (text) => {
          after = 0;
          if (text.startsWith("Пълна")) return pageHeight;
          if (text.startsWith("Тялото")) return bodyH;
          if (text.startsWith("Последен")) return leadH;
          return promptH;
        },
        choices: () => {
          after = gap;
          return choiceH;
        },
        edges: () => ({ before: 0, after }),
      };
      const pages = paginate(
        [
          paragraph(0, "Пълна страница."),
          paragraph(1, "Тялото на страницата."),
          paragraph(2, "Последен абзац преди избора."),
          paragraph(3, "Как ще постъпиш?"),
          { id: "a3:choices", kind: "choices", sceneId: "a3" },
        ],
        pageHeight,
        spaced,
        { spread: true },
      );
      const choiceIndex = pages.findIndex((page) =>
        page.blocks.some((block) => block.kind === "choices"),
      );
      expect(choiceIndex).toBe(1);
      expect(
        pages[choiceIndex]?.blocks.some(
          (block) => block.kind === "paragraph" && block.text?.startsWith("Тялото"),
        ),
      ).toBe(true);
      expect(pages[choiceIndex]?.breakReason).not.toBe("decision group moved");
    }
  });

  it("counts the gap between blocks and ignores it after the last block", () => {
    const block = (index: number) => ({
      id: `prologue:p:${index}`,
      kind: "paragraph" as const,
      sceneId: "prologue" as const,
      index,
      text: `Абзац ${index} със собствена височина.`,
      dropCap: false,
    });
    const spaced = (height: number, gap: number): Measurer => {
      let after = 0;
      return {
        ...measure,
        lineHeight: () => 16,
        paragraph: () => {
          after = gap;
          return height;
        },
        fitWords: () => ({ count: 0, height: 0 }),
        edges: () => ({ before: 0, after }),
      };
    };
    const alone = paginate([block(0)], 200, spaced(160, 50));
    expect(alone).toHaveLength(1);
    expect(alone[0]?.fill).toBeCloseTo(0.8);
    expect(paginate([block(0), block(1)], 200, spaced(80, 50))).toHaveLength(2);
  });
});

function scaledMeasure(factor: number): Measurer {
  const line = Math.round(24 * factor);
  return {
    heading: () => Math.round(48 * factor),
    paragraph: (text) => Math.max(line, Math.ceil(wordTokens(text).length / 8) * line),
    fitWords: (text, _drop, maxHeight) => {
      const tokens = wordTokens(text);
      const count = Math.min(
        tokens.length,
        Math.max(0, Math.floor(maxHeight / line)) * 8,
      );
      return { count, height: count === 0 ? 0 : Math.ceil(count / 8) * line };
    },
    lineHeight: () => line,
    inlineArt: () => Math.round(120 * factor),
    choices: () => Math.round(160 * factor),
    equipment: () => Math.round(240 * factor),
    encounter: () => Math.round(48 * factor),
    encounterHeal: () => Math.round(160 * factor),
  };
}

function assertDecisionPlacement(pages: Page[]) {
  pages.forEach((page, index) => {
    for (const block of page.blocks) {
      if (block.kind !== "paragraph" || block.decisionRole !== "lead") continue;
      const home = pages.findIndex((entry) =>
        entry.blocks.some(
          (item) => item.kind === "choices" && item.sceneId === block.sceneId,
        ),
      );
      expect(home === index || home === index + 1).toBe(true);
    }
    const prompt = page.blocks.find(
      (block) => block.kind === "paragraph" && block.decisionRole === "prompt",
    );
    if (!prompt || prompt.kind !== "paragraph") return;
    const promptAt = page.blocks.indexOf(prompt);
    const choiceAt = page.blocks.findIndex((block) => block.kind === "choices");
    expect(choiceAt).toBe(promptAt + 1);
    const leadHere = page.blocks.some(
      (block) => block.kind === "paragraph" && block.decisionRole === "lead",
    );
    if (!leadHere) {
      expect(
        pages[index - 1]?.blocks.some(
          (block) => block.kind === "paragraph" && block.decisionRole === "lead",
        ),
      ).toBe(true);
    }
  });
}
