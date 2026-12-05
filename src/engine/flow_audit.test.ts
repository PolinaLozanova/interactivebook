import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import { KILNS_MILL_OPENING, KILNS_SCENE_ID, KILNS_TEXT, kilnsParagraphs } from "@/content/kilns";
import { SCENE_BY_ID, SCENES } from "@/content/scenes";
import { UPPER_ROAD_SCENE_ID } from "@/content/upper_road";
import { reduce } from "./game";
import {
  indexForCursor,
  paginate,
  type Measurer,
  type Page,
} from "./paginate";
import { buildStream, revealLinearContinuations, type StreamBlock } from "./reading";
import { createInitialState } from "./state";
import { wordTokens } from "./words";
import type { GameState } from "./types";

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

const PAGE = 520;

describe("continuous reading between scenes", () => {
  const linearScenes = SCENES.filter((scene) =>
    scene.continueTo && scene.kind === "read" && !scene.choices?.length &&
    !scene.check &&
    // The cellar escape opens after the encounter aftermath; see c1c.test.ts.
    scene.id !== "c1c",
  );

  it.each(linearScenes)("$id reveals $continueTo before a page turn", (scene) => {
    const state = revealLinearContinuations({
      ...createInitialState(),
      sceneId: scene.id,
      visited: [scene.id],
    });
    const stream = buildStream(state);
    expect(state.visited).toContain(scene.continueTo);
    expect(stream.some((block) => block.sceneId === scene.continueTo)).toBe(true);
  });
});

function faces(...dice: number[]) {
  let index = 0;
  return () => ((dice[index++] ?? 1) - 0.5) / 6;
}

function pack(state: GameState, ids: string[]) {
  let next = state;
  for (const id of ids) {
    next = reduce(next, { type: "draft", itemId: id, delta: 1 });
  }
  return reduce(next, { type: "confirmLoadout" });
}

function toArrival(route: "choose_a" | "choose_b" | "choose_c", items: string[]) {
  let state = legacyRouteFixture(route);
  return pack(state, items);
}

const smokePack = [
  "herbal_kit",
  "signal_flare",
  "smoke_vial",
  "fire_mix",
  "rope_hook",
  "lockpicks",
];
const trapPack = [
  "herbal_kit",
  "signal_flare",
  "leg_trap",
  "fire_mix",
  "rope_hook",
  "lockpicks",
];
const millPack = CATALOG.slice(0, 6).map((item) => item.id);

function kill(state: GameState, guardId: "g1" | "g2") {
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
  next = reduce(next, { type: "encounterSelect", guardId });
  return reduce(next, { type: "encounterResolve", random: faces(6, 1, 1) });
}

function winCurrent(state: GameState) {
  let next = state;
  for (let step = 0; step < 16; step += 1) {
    if (!next.encounter || next.encounter.phase !== "combat") break;
    const live = (["g1", "g2"] as const).filter((id) => {
      const guard = next.encounter?.guards[id];
      return Boolean(guard?.active && (guard.hp ?? 0) > 0 && !guard.held && !guard.trapped);
    });
    next = kill(next, live[0] ?? "g1");
  }
  return reduce(next, { type: "encounterReveal" });
}

function paragraphs(state: GameState) {
  return buildStream(state)
    .filter(
      (block): block is StreamBlock & { kind: "paragraph"; text: string } =>
        block.kind === "paragraph",
    )
    .map((block) => block.text);
}

function assertFlow(state: GameState, label: string) {
  const stream = buildStream(state);
  const texts = paragraphs(state);
  const joined = texts.join("\n");

  for (let index = 1; index < texts.length; index += 1) {
    expect(texts[index], `${label} duplicate adjacent paragraph`).not.toBe(
      texts[index - 1],
    );
  }

  expect(
    texts.filter((line) => line === "Идват двама."),
    `${label} A2 intro once`,
  ).toHaveLength(state.visited.includes("a2") ? 1 : 0);

  const kilnKinds = state.visited.includes(KILNS_SCENE_ID)
    ? [
        state.visited.includes("a1a") ||
        state.visited.includes("a1b") ||
        state.visited.includes("a1c")
          ? "a1"
          : null,
        state.visited.includes("a2_slit") ? "slit" : null,
        state.visited.includes("a2_listen") ? "listen" : null,
        state.visited.includes("a3a") ? "a3a" : null,
        state.visited.includes("b1a") ? "b1a" : null,
        state.visited.includes("b1b_strike") ||
        state.visited.includes("b1b_wait") ||
        state.visited.includes("b1b_smoke")
          ? "b1b"
          : null,
        state.visited.includes("b1c") || state.visited.includes("b1b_follow_cart") ||
        state.visited.includes("b2a_follow_cart") || state.visited.includes("b3a_follow_cart") || state.visited.includes("b3b_follow_cart")
          ? "b1-quiet"
          : null,
        state.visited.includes("b2a") ? "b2a" : null,
        state.visited.includes("b2b") ? "b2b" : null,
        state.visited.includes("b3b") ? "b3b" : null,
      ].filter(Boolean)
    : [];
  expect(kilnKinds, `${label} kiln arrival`).toHaveLength(
    state.visited.includes(KILNS_SCENE_ID) ? 1 : 0,
  );
  if (state.visited.includes(KILNS_SCENE_ID)) {
    const opening = state.visited.includes("a2_listen")
      ? KILNS_TEXT.openingAfterCart
      : KILNS_TEXT.opening;
    expect(paragraphs(state).filter((line) => line === opening)).toHaveLength(1);
    expect(joined).toContain(opening);
    expect(paragraphs(state).filter((line) => line === KILNS_TEXT.order)).toHaveLength(1);
  }
  if (kilnKinds[0] === "a1") {
    expect(joined).toContain(KILNS_TEXT.a1[0]);
    expect(joined).not.toContain(KILNS_TEXT.a2Listen[0]);
    expect(joined).not.toContain(KILNS_TEXT.a2Slit[0]);
  }
  if (kilnKinds[0] === "listen") {
    expect(joined).toContain(KILNS_TEXT.a2Listen[0]);
    expect(joined).toContain(KILNS_TEXT.appearFirst);
    expect(joined).not.toContain(KILNS_TEXT.a1[1]);
  }
  if (kilnKinds[0] === "slit") {
    expect(joined).toContain(KILNS_TEXT.a2Slit[0]);
    expect(joined).toContain(KILNS_TEXT.appearDeren);
    expect(joined).not.toContain(KILNS_TEXT.a2Listen[0]);
  }
  if (kilnKinds[0] === "a3a") {
    expect(joined).toContain("До навеса са спрели две каруци");
    expect(joined).not.toContain(KILNS_TEXT.a1[1]);
    expect(joined).not.toContain(KILNS_TEXT.a2Listen[0]);
  }
  if (kilnKinds[0] === "b1a") {
    expect(joined).toContain(KILNS_TEXT.appearNote);
    expect(joined).not.toContain(KILNS_TEXT.appearFirst);
    expect(joined).not.toContain(KILNS_TEXT.appearDeren);
    expect(joined).not.toContain(KILNS_TEXT.a1[0]);
    expect(joined).not.toContain(KILNS_TEXT.a2Listen[0]);
  }
  if (kilnKinds[0] === "b1b") {
    expect(joined).not.toContain(KILNS_TEXT.a1[0]);
    expect(joined).not.toContain(KILNS_TEXT.a2Listen[0]);
    if (state.questItems.includes("mill_envoy_note")) {
      expect(joined).toContain(KILNS_TEXT.appearNote);
      expect(joined).not.toContain(KILNS_TEXT.appearFirst);
    } else {
      expect(joined).toContain(KILNS_TEXT.appearFirst);
      expect(joined).not.toContain(KILNS_TEXT.appearNote);
    }
  }
  if (kilnKinds[0] === "b1-quiet") {
    expect(joined).toContain(KILNS_TEXT.appearFirst);
    expect(joined).not.toContain(KILNS_TEXT.appearNote);
    expect(joined).not.toContain(KILNS_TEXT.appearDeren);
    expect(joined).not.toContain(KILNS_TEXT.a1[0]);
    expect(joined).not.toContain(KILNS_TEXT.a2Listen[0]);
    expect(state.questItems).not.toContain("mill_envoy_note");
  }
  if (kilnKinds[0] === "b2a") {
    expect(joined).toContain(KILNS_TEXT.appearNote);
    expect(joined).not.toContain(KILNS_TEXT.appearFirst);
    expect(joined).not.toContain(KILNS_TEXT.appearDeren);
    expect(joined).not.toContain(KILNS_TEXT.a1[0]);
  }
  if (kilnKinds[0] === "b2b") {
    expect(joined).not.toContain(KILNS_TEXT.a1[0]);
    if (state.questItems.includes("mill_envoy_note")) {
      expect(joined).toContain(KILNS_TEXT.appearNote);
      expect(joined).not.toContain(KILNS_TEXT.appearFirst);
    } else {
      expect(joined).toContain(KILNS_TEXT.appearFirst);
      expect(joined).not.toContain(KILNS_TEXT.appearNote);
    }
  }
  if (kilnKinds[0] === "b3b") {
    expect(joined).not.toContain(KILNS_TEXT.a1[0]);
    expect(joined).not.toContain(KILNS_TEXT.appearDeren);
    expect(joined).not.toContain("Илина");
    expect(joined).toContain(KILNS_TEXT.appearFirst);
    expect(joined).not.toContain(KILNS_TEXT.appearNote);
  }

  const marker = stream.findIndex((block) => block.kind === "encounter");
  if (marker >= 0 && state.encounter?.aftermathRevealed) {
    const after = stream.slice(marker + 1).find((block) => block.kind === "paragraph");
    expect(after, `${label} aftermath after combat marker`).toBeTruthy();
    const before = stream.slice(0, marker).filter((block) => block.kind === "paragraph");
    if (after && "text" in after) {
      expect(before.map((block) => ("text" in block ? block.text : ""))).not.toContain(
        after.text,
      );
    }
  }

  const pages = paginate(stream, PAGE, measure);
  assertContinuation(pages, "choices", label);
  assertContinuation(pages, "encounterHeal", label);
  assertContinuation(pages, "encounter", label);

  if (state.encounter?.aftermathRevealed && marker >= 0) {
    const cursorPage = indexForCursor(pages, state.encounter.id, "encounter", 0);
    expect(cursorPage, `${label} combat return page`).toBeGreaterThanOrEqual(0);
    const spread = [
      ...(pages[cursorPage - (cursorPage % 2)]?.blocks ?? []),
      ...(pages[cursorPage - (cursorPage % 2) + 1]?.blocks ?? []),
    ];
    expect(
      spread.some((block) => block.kind === "encounter"),
      `${label} marker on combat-return spread`,
    ).toBe(true);
    const aftermath = stream.find(
      (block, index) => index > marker && block.kind === "paragraph",
    );
    if (aftermath) {
      expect(
        spread.some((block) => block.id === aftermath.id) ||
          pages[cursorPage + 1]?.blocks.some((block) => block.id === aftermath.id),
        `${label} aftermath visible on return or next page`,
      ).toBe(true);
    }
  }
}

function assertContinuation(
  pages: Page[],
  kind: "choices" | "encounterHeal" | "encounter",
  label: string,
) {
  for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
    const page = pages[pageIndex]!;
    const last = page.blocks.at(-1);
    if (last?.kind !== kind) continue;
    const nextBlock = pages
      .slice(pageIndex)
      .flatMap((entry, offset) =>
        offset === 0 ? entry.blocks.slice(entry.blocks.indexOf(last) + 1) : entry.blocks,
      )[0];
    if (!nextBlock) continue;
    if (nextBlock.kind !== "heading" && nextBlock.kind !== "paragraph") continue;
    const samePage = page.blocks.includes(nextBlock);
    const nextPage = pages[pageIndex + 1]?.blocks[0] === nextBlock;
    expect(
      samePage || nextPage,
      `${label} ${kind} must be followed by story on this or the next page`,
    ).toBe(true);
    if (
      (kind === "encounterHeal" || kind === "choices") &&
      page.blocks[0]?.kind === kind
    ) {
      const follow =
        nextBlock.kind === "heading"
          ? 48
          : Math.max(24, Math.ceil(((nextBlock.text ?? "").length / 40) * 24));
      if (160 + follow <= PAGE) {
        expect(
          samePage,
          `${label} ${kind} should keep following story on the same page`,
        ).toBe(true);
      }
    }
  }
}

describe("replay: stream and page flow after choices and combat", () => {
  it("keeps prologue and briefing answers on the choice page when they fit", () => {
    for (const choice of ["choose_a", "choose_b", "choose_c"] as const) {
      let state = legacyRouteFixture(choice);
      assertFlow(state, choice);
    }
  });

  it("replays B and C to their written ends", () => {
    for (const [route, first] of [
      ["choose_b", "b1"],
      ["choose_b", "b2"],
      ["choose_b", "b3"],
      ["choose_c", "c1"],
      ["choose_c", "c2"],
      ["choose_c", "c3"],
    ] as const) {
      const arrival = toArrival(route, millPack);
      const opened = reduce(arrival, { type: "choose", choiceId: first });
      assertFlow(opened, first);
      const revisedScenes: Record<string, string> = { b1: "b1_ilina", b2: "b2_sevar", b3: "b3_accounts" };
      expect(opened.sceneId).toBe(revisedScenes[first] ?? first);
    }
  });

  it("replays A3 to its unpublished boundary without leaking A2 copy", () => {
    const hut = reduce(toArrival("choose_a", millPack), {
      type: "choose",
      choiceId: "a3",
    });
    assertFlow(hut, "a3");
    expect(paragraphs(hut).join(" ")).not.toContain("Идват двама");
  });

  it("replays A1 victories through the road and A1 kiln copy", () => {
    const runs: { label: string; play: () => GameState }[] = [
      {
        label: "a1a ditch 4-6",
        play: () => {
          let state = reduce(toArrival("choose_a", smokePack), {
            type: "choose",
            choiceId: "a1",
          });
          state = reduce(state, { type: "choose", choiceId: "a1a" });
          state = reduce(state, { type: "choose", choiceId: "a1a_ditch" });
          state = reduce(state, { type: "encounterDeren", random: faces(5) });
          return winCurrent(state);
        },
      },
      {
        label: "a1a ditch 2-3",
        play: () => {
          let state = reduce(toArrival("choose_a", smokePack), {
            type: "choose",
            choiceId: "a1",
          });
          state = reduce(state, { type: "choose", choiceId: "a1a" });
          state = reduce(state, { type: "choose", choiceId: "a1a_ditch" });
          state = reduce(state, { type: "encounterDeren", random: faces(2) });
          return winCurrent(state);
        },
      },
      {
        label: "a1a ditch death",
        play: () => {
          let state = reduce(toArrival("choose_a", smokePack), {
            type: "choose",
            choiceId: "a1",
          });
          state = reduce(state, { type: "choose", choiceId: "a1a" });
          state = reduce(state, { type: "choose", choiceId: "a1a_ditch" });
          state = reduce(state, { type: "encounterDeren", random: faces(1) });
          return winCurrent(state);
        },
      },
      {
        label: "a1a woodpile",
        play: () => {
          let state = reduce(toArrival("choose_a", smokePack), {
            type: "choose",
            choiceId: "a1",
          });
          state = reduce(state, { type: "choose", choiceId: "a1a" });
          state = reduce(state, { type: "choose", choiceId: "a1a_woodpile" });
          return winCurrent(state);
        },
      },
      {
        label: "a1b trap",
        play: () => {
          let state = reduce(toArrival("choose_a", trapPack), {
            type: "choose",
            choiceId: "a1",
          });
          state = reduce(state, { type: "choose", choiceId: "a1b" });
          state = reduce(state, { type: "choose", choiceId: "a1b_trap" });
          return winCurrent(state);
        },
      },
      {
        label: "a1b sword",
        play: () => {
          let state = reduce(toArrival("choose_a", millPack), {
            type: "choose",
            choiceId: "a1",
          });
          state = reduce(state, { type: "choose", choiceId: "a1b" });
          state = reduce(state, { type: "choose", choiceId: "a1b_sword" });
          return winCurrent(state);
        },
      },
      {
        label: "a1c rasp",
        play: () => {
          let state = reduce(toArrival("choose_a", millPack), {
            type: "choose",
            choiceId: "a1",
          });
          state = reduce(state, { type: "choose", choiceId: "a1c" });
          state = reduce(state, { type: "choose", choiceId: "a1c_rasp" });
          return winCurrent(state);
        },
      },
      {
        label: "a1c sword live",
        play: () => {
          let state = reduce(toArrival("choose_a", millPack), {
            type: "choose",
            choiceId: "a1",
          });
          state = reduce(state, { type: "choose", choiceId: "a1c" });
          state = reduce(state, { type: "choose", choiceId: "a1c_sword" });
          state = reduce(state, { type: "encounterDeren", random: faces(5) });
          return winCurrent(state);
        },
      },
      {
        label: "a1c sword dead",
        play: () => {
          let state = reduce(toArrival("choose_a", millPack), {
            type: "choose",
            choiceId: "a1",
          });
          state = reduce(state, { type: "choose", choiceId: "a1c" });
          state = reduce(state, { type: "choose", choiceId: "a1c_sword" });
          state = reduce(state, { type: "encounterDeren", random: faces(1) });
          return winCurrent(state);
        },
      },
    ];

    for (const run of runs) {
      let revealed = run.play();
      if (!revealed.visited.includes(UPPER_ROAD_SCENE_ID)) {
        revealed = reduce(revealed, { type: "advance" });
      }
      assertFlow(revealed, run.label);
      expect(revealed.visited, run.label).toContain(UPPER_ROAD_SCENE_ID);
      expect(revealed.visited, run.label).toContain(KILNS_SCENE_ID);
      const stream = buildStream(revealed);
      const choices = stream.findIndex(
        (block) => block.kind === "choices" && block.sceneId === revealed.encounter?.id,
      );
      const marker = stream.findIndex((block) => block.kind === "encounter");
      expect(marker, run.label).toBeGreaterThan(choices);
      const road = stream.findIndex(
        (block) =>
          block.sceneId === UPPER_ROAD_SCENE_ID && block.kind === "paragraph",
      );
      expect(road, run.label).toBeGreaterThan(marker);
    }
  });

  it("replays A1 care skip and use without wrapping the road around the log", () => {
    let state = reduce(toArrival("choose_a", smokePack), {
      type: "choose",
      choiceId: "a1",
    });
    state = reduce(state, { type: "choose", choiceId: "a1a" });
    state = reduce(state, { type: "choose", choiceId: "a1a_ditch" });
    state = reduce(state, { type: "encounterDeren", random: faces(2) });
    let wounded = winCurrent({ ...state, health: 18 });
    expect(wounded.visited).not.toContain(UPPER_ROAD_SCENE_ID);
    assertFlow(wounded, "a1a care pending");
    const healed = reduce(wounded, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "kalian",
    });
    assertFlow(healed, "a1a after herbal");
    expect(healed.visited).not.toContain(UPPER_ROAD_SCENE_ID);
    const clothed = reduce(healed, { type: "encounterCloth" });
    assertFlow(clothed, "a1a after cloth");
    expect(clothed.visited).toContain(UPPER_ROAD_SCENE_ID);
    expect(clothed.visited).toContain(KILNS_SCENE_ID);
  });

  it("replays both A2 paths to the shared courtyard", () => {
    const a2 = reduce(toArrival("choose_a", millPack), {
      type: "choose",
      choiceId: "a2",
    });
    assertFlow(a2, "a2 intro");

    for (const choiceId of ["a2_slit", "a2_listen"]) {
      const state = reduce(a2, { type: "choose", choiceId });
      assertFlow(state, choiceId);
      expect(state.encounter).toBeNull();
      expect(state.visited).toContain(KILNS_SCENE_ID);
      expect(paragraphs(state)).toContain(SCENE_BY_ID[choiceId]!.paragraphs[0]);
    }
  });
  it("routes A3a to the shared courtyard and keeps A3b on the cell", () => {
    const a3 = reduce(toArrival("choose_a", millPack), {
      type: "choose",
      choiceId: "a3",
    });
    const a3a = reduce(a3, { type: "choose", choiceId: "a3a" });
    assertFlow(a3a, "a3a kilns");
    expect(a3a.visited).toContain(KILNS_SCENE_ID);
    expect(a3a.visited).not.toContain("a3b_kilns");
    expect(paragraphs(a3a)).toEqual(
      expect.arrayContaining(kilnsParagraphs(a3a)),
    );

    const captured = reduce(a3, { type: "choose", choiceId: "a3b" });
    assertFlow(captured, "a3b capture");
    expect(captured.visited).toContain("a3b_kilns");
    expect(captured.visited).not.toContain(KILNS_SCENE_ID);
  });

  it("routes Ilina's two choices to the cell or shared courtyard", () => {
    const b1 = reduce(toArrival("choose_b", millPack), {
      type: "choose",
      choiceId: "b1",
    });
    expect(b1.sceneId).toBe("b1_ilina");
    expect(SCENE_BY_ID[b1.sceneId]?.choices?.map(({ id }) => id))
      .toEqual(["b1a_capture", "b1b_follow_cart"]);

    const captured = reduce(b1, { type: "choose", choiceId: "b1a_capture" });
    assertFlow(captured, "B1a capture");
    expect(captured.sceneId).toBe("b1a_cell");
    expect(captured.encounter).toBeNull();
    expect(captured.visited).not.toContain(KILNS_SCENE_ID);
    expect(captured.inventory).toEqual({});
    expect(captured.appliedEnter.filter((id) => id === "b1a_cell")).toHaveLength(1);

    const followed = reduce(b1, { type: "choose", choiceId: "b1b_follow_cart" });
    assertFlow(followed, "B1b kilns");
    expect(followed.sceneId).toBe(KILNS_SCENE_ID);
    expect(followed.inventory).toEqual(b1.inventory);
    expect(paragraphs(followed)).toEqual(expect.arrayContaining(kilnsParagraphs(followed)));
    expect(paragraphs(followed)).toContain(KILNS_TEXT.river);
    expect(paragraphs(followed)).not.toContain(KILNS_MILL_OPENING);
  });

  it("routes Sevar's new choices to the shared courtyard or the cell", () => {
    const b2 = reduce(toArrival("choose_b", millPack), {
      type: "choose",
      choiceId: "b2",
    });
    expect(b2.sceneId).toBe("b2_sevar");
    const followed = reduce(b2, { type: "choose", choiceId: "b2a_follow_cart" });
    assertFlow(followed, "new B2a kilns");
    expect(followed.sceneId).toBe(KILNS_SCENE_ID);
    expect(followed.inventory).toEqual(b2.inventory);
    expect(paragraphs(followed)).toContain(KILNS_TEXT.river);
    expect(paragraphs(followed)).not.toContain(KILNS_MILL_OPENING);

    const captured = reduce(b2, { type: "choose", choiceId: "b2b_capture" });
    assertFlow(captured, "new B2b capture");
    expect(captured.sceneId).toBe("b2b_cell");
    expect(captured.visited).not.toContain(KILNS_SCENE_ID);
    expect(captured.encounter).toBeNull();
    expect(captured.inventory).toEqual({});
    expect(captured.appliedEnter.filter((id) => id === "b2b_cell")).toHaveLength(1);
  });

  it("keeps the previous B2a and B2b paths playable for saved games", () => {
    const arrival = toArrival("choose_b", millPack);
    const b2 = { ...arrival, sceneId: "b2", visited: [...arrival.visited, "b2"] };
    let open = reduce(b2, { type: "choose", choiceId: "b2a" });
    open = winCurrent(open);
    const asked = reduce(open, { type: "choose", choiceId: "b2a_kilns" });
    assertFlow(asked, "b2a kilns");
    expect(asked.visited).toContain(KILNS_SCENE_ID);
    expect(asked.questItems).toContain("mill_envoy_note");
    expect(asked.questItems).not.toContain("mill_waybill");

    let hide = reduce(b2, { type: "choose", choiceId: "b2b" });
    hide = reduce(hide, { type: "encounterDeren", random: faces(5) });
    const waited = reduce(hide, { type: "choose", choiceId: "b2b_wait" });
    assertFlow(waited, "b2b wait kilns");
    expect(waited.visited).toContain(KILNS_SCENE_ID);
    expect(waited.questItems).not.toContain("mill_envoy_note");

    let enter = reduce(hide, { type: "choose", choiceId: "b2b_enter" });
    enter = reduce(enter, { type: "encounterBegin" });
    enter = winCurrent(enter);
    assertFlow(enter, "b2b enter kilns");
    expect(enter.visited).toContain(KILNS_SCENE_ID);
    expect(enter.questItems).toContain("mill_envoy_note");

    let betray = reduce(b2, { type: "choose", choiceId: "b2b" });
    betray = reduce(betray, { type: "encounterDeren", random: faces(2) });
    betray = reduce(betray, { type: "encounterBegin" });
    betray = winCurrent(betray);
    assertFlow(betray, "b2b betray kilns");
    expect(betray.visited).toContain(KILNS_SCENE_ID);
    expect(betray.questItems).toContain("mill_envoy_note");
    expect(paragraphs(betray).join("\n")).not.toContain(
      "Шест чувала стоят при пещите",
    );
  });

  it("follows the oats cart in B3a and both B3b routes", () => {
    const b3 = reduce(toArrival("choose_b", millPack), {
      type: "choose",
      choiceId: "b3",
    });
    expect(b3.sceneId).toBe("b3_accounts");
    expect(paragraphs(b3).join(" ")).toContain("Илина се тревожи.");
    const questioned = reduce(b3, { type: "choose", choiceId: "b3b" });
    expect(questioned.sceneId).toBe("b3b_rework");
    expect(paragraphs(questioned).join(" ")).toContain("От Ордена на лечителите е.");
    for (const choiceId of ["b3b_release_sevar", "b3b_bind_sevar"]) {
      const pursued = reduce(questioned, { type: "choose", choiceId });
      assertFlow(pursued, choiceId);
      expect(pursued.visited).toContain(choiceId);
      expect(pursued.visited).toContain("b3b_follow_cart");
      expect(pursued.sceneId).toBe(KILNS_SCENE_ID);
      expect(pursued.flags).not.toContain("gear_confiscated");
      expect(pursued.questItems).not.toContain("mill_orven_order");
    }
    const followed = reduce(b3, { type: "choose", choiceId: "b3a" });
    assertFlow(followed, "b3a pursuit");
    expect(followed.visited).toContain("b3a_follow_cart");
    expect(followed.visited).toContain(KILNS_SCENE_ID);
    expect(followed.flags).not.toContain("gear_confiscated");
    expect(followed.questItems).not.toContain("mill_orven_order");
    expect(paragraphs(followed).join(" ")).toContain(KILNS_TEXT.appearFirst);
  });
});
