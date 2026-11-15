import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import { SCENE_BY_ID, SCENES } from "@/content/scenes";
import {
  KILNS_CHOICE_LABELS,
  KILNS_SCENE_ID,
  KILNS_TEXT,
  kilnsParagraphs,
} from "@/content/kilns";
import {
  UPPER_ROAD_SCENE_ID,
  UPPER_ROAD_TEXT,
  derenAccompanies,
} from "@/content/upper_road";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import {
  advanceReading,
  buildStream,
  canUnlockForward,
  cursorAfterHutCare,
  revealLinearContinuations,
} from "./reading";
import {
  indexForCursor,
  nextIndex,
  paginate,
  snapIndex,
  type Measurer,
} from "./paginate";
import { encounterAftermathCursor } from "./encounter";
import { wordTokens } from "./words";
import { A1A } from "@/content/a1a";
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

function playToA1(ids: string[]) {
  let state = revealLinearContinuations(createInitialState());
  state = reduce(state, { type: "choose", choiceId: "choose_a" });
  state = packItems(state, ids);
  return reduce(state, { type: "choose", choiceId: "a1" });
}

const smokePack = [
  "herbal_kit",
  "trail_food",
  "smoke_vial",
  "fire_mix",
  "rope_hook",
  "lockpicks",
];
const trapPack = [
  "herbal_kit",
  "trail_food",
  "leg_trap",
  "fire_mix",
  "rope_hook",
  "lockpicks",
];
const a1cPack = CATALOG.slice(0, 6).map((item) => item.id);

function enterA1a() {
  return reduce(playToA1(smokePack), { type: "choose", choiceId: "a1a" });
}

function enterA1b() {
  return reduce(playToA1(trapPack), { type: "choose", choiceId: "a1b" });
}

function enterA1c() {
  return reduce(playToA1(a1cPack), { type: "choose", choiceId: "a1c" });
}

function takeDitch(die: number) {
  let next = reduce(enterA1a(), { type: "choose", choiceId: "a1a_ditch" });
  next = reduce(next, { type: "encounterDeren", random: faces(die) });
  return reduce(next, { type: "encounterBegin" });
}

function takeA1bTrap() {
  return reduce(enterA1b(), { type: "choose", choiceId: "a1b_trap" });
}

function takeA1cRasp() {
  return reduce(enterA1c(), { type: "choose", choiceId: "a1c_rasp" });
}

function takeA1cSword(die: number) {
  let next = reduce(enterA1c(), { type: "choose", choiceId: "a1c_sword" });
  next = reduce(next, { type: "encounterDeren", random: faces(die) });
  return reduce(next, { type: "encounterBegin" });
}

function killGuard(
  state: ReturnType<typeof createInitialState>,
  guardId: "g1" | "g2",
  extraDice: number[] = [],
) {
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
  next = reduce(next, {
    type: "encounterResolve",
    random: faces(6, 1, ...extraDice),
  });
  return next;
}

function revealWin(
  state: ReturnType<typeof createInitialState>,
  health?: number,
) {
  const next = health == null ? state : { ...state, health };
  return reduce(next, { type: "encounterReveal" });
}

function winDitchHold(health?: number) {
  let state = takeDitch(5);
  state = killGuard(state, "g1");
  state = killGuard(state, "g1");
  return revealWin(state, health);
}

function winDitchWound(health?: number) {
  let state = takeDitch(2);
  state = killGuard(state, "g1");
  state = killGuard(state, "g1");
  state = killGuard(state, "g2");
  state = killGuard(state, "g2");
  return revealWin(state, health);
}

function winDitchDead(health?: number) {
  let state = takeDitch(1);
  state = killGuard(state, "g1");
  state = killGuard(state, "g1");
  state = killGuard(state, "g2");
  state = killGuard(state, "g2");
  return revealWin(state, health);
}

function winA1bTrap(health?: number) {
  let state = takeA1bTrap();
  state = killGuard(state, "g2");
  state = killGuard(state, "g2");
  return revealWin(state, health);
}

function winA1cSwordLive(health?: number) {
  let state = takeA1cSword(5);
  state = killGuard(state, "g1");
  state = killGuard(state, "g1", [1]);
  state = killGuard(state, "g2");
  state = killGuard(state, "g2");
  return revealWin(state, health);
}

function winA1cRaspEarly(health?: number) {
  let state = takeA1cRasp();
  state = {
    ...state,
    encounter: state.encounter && {
      ...state.encounter,
      guards: {
        ...state.encounter.guards,
        g1: { ...state.encounter.guards.g1, hp: 4 },
      },
    },
  };
  state = killGuard(state, "g1");
  return revealWin(state, health);
}

function winA1cSwordDead(health?: number) {
  let state = takeA1cSword(1);
  state = killGuard(state, "g1");
  state = killGuard(state, "g1", [1]);
  state = killGuard(state, "g2");
  state = killGuard(state, "g2");
  return revealWin(state, health);
}

function toRoad(state: ReturnType<typeof createInitialState>) {
  return advanceReading(state);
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

function expectedRoad(withCompanion: boolean) {
  return [
    ...UPPER_ROAD_TEXT.opening,
    ...(withCompanion ? UPPER_ROAD_TEXT.withDeren : UPPER_ROAD_TEXT.alone),
    ...UPPER_ROAD_TEXT.arrival,
  ];
}

const FAMILY_MARK = "Баща ми бележеше";

describe("upper road from hut victories", () => {
  it("keeps kiln choices unpublished and uses the approved shared copy", () => {
    const scene = SCENE_BY_ID[UPPER_ROAD_SCENE_ID];
    const kilns = SCENE_BY_ID[KILNS_SCENE_ID];
    expect(SCENES.some((entry) => entry.id === UPPER_ROAD_SCENE_ID)).toBe(true);
    expect(scene?.paragraphs).toEqual([...UPPER_ROAD_TEXT.opening]);
    expect(scene?.continueTo).toBe(KILNS_SCENE_ID);
    expect(scene?.choices ?? []).toEqual([]);
    expect(kilns?.kicker).toBe("При пещите");
    expect(kilns?.paragraphs).toEqual([]);
    expect(kilns?.choices?.map((choice) => choice.label)).toEqual([
      ...KILNS_CHOICE_LABELS,
    ]);
    expect(kilns?.choices?.every((choice) => choice.unwritten)).toBe(true);
    expect(SCENE_BY_ID.a1a?.continueTo).toBe(UPPER_ROAD_SCENE_ID);
    expect(SCENE_BY_ID.a1b?.continueTo).toBe(UPPER_ROAD_SCENE_ID);
    expect(SCENE_BY_ID.a1c?.continueTo).toBe(UPPER_ROAD_SCENE_ID);
  });

  it("opens the road after A1a, A1b and A1c victories with Deren accompanying", () => {
    for (const revealed of [
      winDitchHold(),
      winA1bTrap(),
      winA1cRaspEarly(),
    ]) {
      expect(derenAccompanies(revealed), revealed.encounter?.id).toBe(true);
      expect(revealed.visited, revealed.encounter?.id).toContain(
        UPPER_ROAD_SCENE_ID,
      );
      expect(revealed.visited, revealed.encounter?.id).toContain(KILNS_SCENE_ID);
      expect(paragraphsOf(revealed, UPPER_ROAD_SCENE_ID)).toEqual(
        expectedRoad(true),
      );
      expect(paragraphsOf(revealed, KILNS_SCENE_ID)).toEqual(
        kilnsParagraphs(revealed),
      );
      expect(paragraphsOf(revealed, KILNS_SCENE_ID)).toEqual(
        expect.arrayContaining([
          ...KILNS_TEXT.a1,
          ...KILNS_TEXT.a1Deren,
          KILNS_TEXT.appearDeren,
          ...KILNS_TEXT.courtyard,
          ...KILNS_TEXT.derenCourtyard,
        ]),
      );
      expect(paragraphsOf(revealed, KILNS_SCENE_ID)).not.toContain(
        KILNS_TEXT.appearFirst,
      );
      expect(paragraphsOf(revealed, KILNS_SCENE_ID)).not.toContain(
        KILNS_TEXT.appearNote,
      );
      expect(paragraphsOf(revealed, KILNS_SCENE_ID)).not.toEqual(
        expect.arrayContaining([...KILNS_TEXT.letter]),
      );
      expect(
        buildStream(revealed).filter(
          (block) =>
            block.kind === "heading" &&
            (block.sceneId === UPPER_ROAD_SCENE_ID ||
              block.sceneId === KILNS_SCENE_ID),
        ),
      ).toEqual([]);
      expect(
        buildStream(revealed).some(
          (block) => block.kind === "choices" && block.sceneId === KILNS_SCENE_ID,
        ),
      ).toBe(true);
      expect(paragraphsOf(revealed, UPPER_ROAD_SCENE_ID)).not.toContain(
        UPPER_ROAD_TEXT.alone[0],
      );
      expect(paragraphsOf(revealed, UPPER_ROAD_SCENE_ID).join(" ")).not.toContain(
        FAMILY_MARK,
      );
      expect(revealed.flags).toContain("kiln_lead");
      expect(canUnlockForward(revealed)).toBe(false);
    }
  });

  it("holds the road until hut care is used or skipped", () => {
    const wounded = winDitchWound();
    expect(wounded.visited).not.toContain(UPPER_ROAD_SCENE_ID);
    expect(buildStream(wounded).some((block) => block.kind === "encounterHeal")).toBe(
      true,
    );
    expect(buildStream(wounded).some((block) => block.sceneId === UPPER_ROAD_SCENE_ID)).toBe(
      false,
    );
    const skipped = toRoad(wounded);
    expect(skipped.visited).toContain(UPPER_ROAD_SCENE_ID);
    expect(paragraphsOf(skipped, UPPER_ROAD_SCENE_ID)).toEqual(expectedRoad(true));
  });

  it("uses the solo fork after Deren dies on A1a and A1c", () => {
    for (const revealed of [winDitchDead(), winA1cSwordDead()]) {
      expect(derenAccompanies(revealed), revealed.encounter?.id).toBe(false);
      expect(paragraphsOf(revealed, UPPER_ROAD_SCENE_ID)).toEqual(
        expectedRoad(false),
      );
      expect(paragraphsOf(revealed, UPPER_ROAD_SCENE_ID)).not.toContain(
        UPPER_ROAD_TEXT.withDeren[0],
      );
      expect(revealed.flags).toContain("deren_dead");
      expect(paragraphsOf(revealed, KILNS_SCENE_ID)).toEqual(
        kilnsParagraphs(revealed),
      );
      expect(paragraphsOf(revealed, KILNS_SCENE_ID)).toEqual(
        expect.arrayContaining([
          ...KILNS_TEXT.a1,
          KILNS_TEXT.appearDeren,
          ...KILNS_TEXT.courtyard,
        ]),
      );
      expect(paragraphsOf(revealed, KILNS_SCENE_ID)).not.toContain(
        KILNS_TEXT.a1Deren[0],
      );
      expect(paragraphsOf(revealed, KILNS_SCENE_ID)).not.toContain(
        KILNS_TEXT.derenCourtyard[0],
      );
    }
  });

  it("does not open the road from defeat or before aftermath", () => {
    let fighting = takeDitch(5);
    expect(canUnlockForward(fighting)).toBe(false);
    expect(toRoad(fighting).sceneId).toBe("a1a");

    fighting = killGuard(fighting, "g1");
    fighting = killGuard(fighting, "g1");
    expect(fighting.encounter?.phase).toBe("victory");
    expect(canUnlockForward(fighting)).toBe(false);
    expect(toRoad(fighting).sceneId).toBe("a1a");

    let dead = takeDitch(5);
    dead = { ...dead, health: 3 };
    dead = reduce(dead, { type: "encounterSelect", guardId: "g1" });
    dead = reduce(dead, { type: "encounterResolve", random: faces(1, 6) });
    expect(dead.encounter?.phase).toBe("defeat");
    const revealed = reduce(dead, { type: "encounterReveal" });
    expect(canUnlockForward(revealed)).toBe(false);
    expect(toRoad(revealed).sceneId).toBe("a1a");
    expect(revealed.visited).not.toContain(UPPER_ROAD_SCENE_ID);
  });

  it("restores the road passage on reload without reapplying healing or inventory", () => {
    const injured = winDitchHold(20);
    expect(injured.visited).not.toContain(UPPER_ROAD_SCENE_ID);
    const state = reduce(injured, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "kalian",
    });
    expect(state.health).toBe(24);
    expect(state.inventory.herbal_kit ?? 0).toBe(0);
    expect(state.visited).toContain(UPPER_ROAD_SCENE_ID);
    expect(state.sceneId).toBe(KILNS_SCENE_ID);
    const cursor = cursorAfterHutCare(injured, state);
    expect(cursor).toEqual({
      sceneId: injured.encounter!.id,
      blockId: "encounterHeal",
      word: 0,
    });
    const saved = parseSave(
      JSON.stringify(serialize(state, { cursor: cursor!, fontScale: 100 })),
    )!;
    expect(saved.state.visited).toContain(UPPER_ROAD_SCENE_ID);
    expect(saved.state.sceneId).toBe(KILNS_SCENE_ID);
    expect(saved.presentation.cursor).toEqual(cursor);
    expect(paragraphsOf(saved.state, UPPER_ROAD_SCENE_ID)).toEqual(
      expectedRoad(true),
    );
    expect(saved.state.health).toBe(24);
    expect(saved.state.inventory.herbal_kit ?? 0).toBe(0);
    const again = reduce(saved.state, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "kalian",
    });
    expect(again.health).toBe(24);
    expect(again.inventory.herbal_kit ?? 0).toBe(0);
    expect(again.inventory.trail_food).toBe(saved.state.inventory.trail_food);
  });

  it("uses the herbal kit once after hut victories and opens the next unread road text", () => {
    const setups = [
      { label: "a1a with Deren", start: () => winDitchHold(20), companion: true },
      { label: "a1a without Deren", start: () => winDitchDead(20), companion: false },
      { label: "a1b with Deren", start: () => winA1bTrap(20), companion: true },
      {
        label: "a1c sword with Deren",
        start: () => winA1cSwordLive(20),
        companion: true,
      },
    ];
    for (const setup of setups) {
      const injured = setup.start();
      expect(
        buildStream(injured).some((block) => block.kind === "encounterHeal"),
        setup.label,
      ).toBe(true);
      expect(
        buildStream(injured).some(
          (block) => block.sceneId === UPPER_ROAD_SCENE_ID,
        ),
        setup.label,
      ).toBe(false);
      const beforeKits = injured.inventory.herbal_kit ?? 0;
      expect(beforeKits, setup.label).toBeGreaterThan(0);
      const healed = reduce(injured, {
        type: "encounterHeal",
        itemId: "herbal_kit",
        target: "kalian",
      });
      expect(healed.health, setup.label).toBe(24);
      expect(healed.inventory.herbal_kit ?? 0, setup.label).toBe(beforeKits - 1);
      expect(healed.visited, setup.label).toContain(UPPER_ROAD_SCENE_ID);
      expect(healed.sceneId, setup.label).toBe(KILNS_SCENE_ID);
      expect(paragraphsOf(healed, UPPER_ROAD_SCENE_ID), setup.label).toEqual(
        expectedRoad(setup.companion),
      );
      expect(cursorAfterHutCare(injured, healed), setup.label).toEqual({
        sceneId: injured.encounter!.id,
        blockId: "encounterHeal",
        word: 0,
      });
      expect(healed.encounter?.careUsed, setup.label).toContain("herbal");
      const twice = reduce(healed, {
        type: "encounterHeal",
        itemId: "herbal_kit",
        target: "kalian",
      });
      expect(twice.health, setup.label).toBe(24);
      expect(twice.inventory.herbal_kit ?? 0, setup.label).toBe(beforeKits - 1);
      expect(
        buildStream(healed).some((block) => block.kind === "encounterHeal"),
        setup.label,
      ).toBe(true);
    }
  });

  it("stays in the hut while Deren still needs care", () => {
    const injured = winDitchWound(20);
    const treated = reduce(injured, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "deren",
    });
    expect(treated.visited).not.toContain(UPPER_ROAD_SCENE_ID);
    expect(treated.health).toBe(20);
    expect(treated.encounter?.derenTreated).toBe(true);
    expect(cursorAfterHutCare(injured, treated)).toEqual({
      sceneId: "a1a",
      blockId: "encounterHeal",
      word: 0,
    });
    expect(buildStream(treated).some((block) => block.kind === "encounterHeal")).toBe(
      true,
    );
    const thenKalian = reduce(treated, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "kalian",
    });
    expect(thenKalian.health).toBe(20);
    expect(thenKalian.inventory.herbal_kit ?? 0).toBe(0);
  });
});

describe("reader cursor after hut care", () => {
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

  it("anchors pagination to the upper-road text, not a missing heal block", () => {
    const revealed = winA1cSwordLive(20);
    const before = paginate(buildStream(revealed), 280, measure);
    expect(
      indexForCursor(before, "a1c", "encounterHeal", 0),
    ).toBeGreaterThan(indexForCursor(before, "a1c", "encounter", 0));

    const healed = reduce(revealed, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "kalian",
    });
    const afterPages = paginate(buildStream(healed), 280, measure);
    const healLog = indexForCursor(afterPages, "a1c", "encounterHeal", 0);
    const hutStart = indexForCursor(afterPages, "a1c", "encounter", 0);
    const road = indexForCursor(afterPages, UPPER_ROAD_SCENE_ID, "p:0", 0);
    expect(healLog).toBeGreaterThan(hutStart);
    expect(road).toBeGreaterThanOrEqual(healLog);
    expect(
      afterPages[road]?.blocks.some(
        (block) =>
          block.sceneId === UPPER_ROAD_SCENE_ID && block.kind === "paragraph",
      ),
    ).toBe(true);
    expect(A1A.herbalHeal).toBe(6);
  });

  it("keeps healing as the last hut block so later text cannot wrap around it", () => {
    const injured = winA1cSwordLive(20);
    const stream = buildStream(injured);
    const kinds = stream.map((block) => block.kind);
    expect(kinds.at(-1)).toBe("encounterHeal");
    expect(stream.some((block) => block.sceneId === UPPER_ROAD_SCENE_ID)).toBe(
      false,
    );
    const pages = paginate(stream, 280, measure);
    const healPage = indexForCursor(pages, injured.encounter!.id, "encounterHeal", 0);
    expect(
      pages.slice(healPage + 1).every((page) =>
        page.blocks.every((block) => block.sceneId !== UPPER_ROAD_SCENE_ID),
      ),
    ).toBe(true);
  });

  it("shows the road on the post-combat spread and advances past it", () => {
    const runs = [
      { label: "a1c rasp, no healing", start: winA1cRaspEarly },
      { label: "a1a with Deren", start: winDitchHold },
      { label: "a1a without Deren", start: winDitchDead },
      { label: "a1b with Deren", start: winA1bTrap },
      { label: "a1c sword without Deren", start: winA1cSwordDead },
    ];
    for (const run of runs) {
      const revealed = run.start();
      const stream = buildStream(revealed);
      const kinds = stream.map((block) => block.kind);
      const marker = kinds.lastIndexOf("encounter");
      const road = stream.findIndex(
        (block) =>
          block.sceneId === UPPER_ROAD_SCENE_ID && block.kind === "paragraph",
      );
      expect(marker, run.label).toBeGreaterThan(-1);
      expect(road, run.label).toBeGreaterThan(marker);
      expect(
        stream.slice(marker, road).some((block) => block.kind === "heading"),
        run.label,
      ).toBe(false);
      if (run.label.includes("no healing")) {
        expect(kinds, run.label).not.toContain("encounterHeal");
      }

      const pages = paginate(stream, 360, measure);
      const cursor = encounterAftermathCursor(revealed)!;
      const markerPage = indexForCursor(
        pages,
        cursor.sceneId,
        cursor.blockId,
        cursor.word,
      );
      const left = snapIndex(markerPage, pages, true);
      const facing = pages[left + 1];
      const spread = [...(pages[left]?.blocks ?? []), ...(facing?.blocks ?? [])];
      expect(
        spread.some((block) => block.kind === "encounter"),
        run.label,
      ).toBe(true);
      const roadFits = spread.some(
        (block) =>
          block.sceneId === UPPER_ROAD_SCENE_ID && block.kind === "paragraph",
      );
      const roadPage = indexForCursor(pages, UPPER_ROAD_SCENE_ID, "p:0", 0);
      expect(roadPage, run.label).toBeGreaterThanOrEqual(left);
      const next = nextIndex(left, pages, true);
      expect(next, run.label).toBeGreaterThan(left);
      if (roadFits) {
        expect(next, run.label).toBe(left + 2);
      }
    }
  });

  it("keeps the used kit on the page as a disabled log and shows the road after it", () => {
    const injured = winA1cSwordLive(20);
    const beforePages = paginate(buildStream(injured), 360, measure);
    const healPage = indexForCursor(
      beforePages,
      injured.encounter!.id,
      "encounterHeal",
      0,
    );
    const healed = reduce(injured, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "kalian",
    });
    const cursor = cursorAfterHutCare(injured, healed)!;
    expect(cursor).toEqual({
      sceneId: "a1c",
      blockId: "encounterHeal",
      word: 0,
    });
    const pages = paginate(buildStream(healed), 360, measure);
    const left = snapIndex(
      indexForCursor(pages, cursor.sceneId, cursor.blockId, cursor.word),
      pages,
      true,
    );
    expect(left).toBe(snapIndex(healPage, beforePages, true));
    expect(
      pages[left]?.blocks.some((block) => block.kind === "encounterHeal") ||
        pages[left + 1]?.blocks.some((block) => block.kind === "encounterHeal"),
    ).toBe(true);
    const stream = buildStream(healed);
    const healAt = stream.findIndex((block) => block.kind === "encounterHeal");
    const roadAt = stream.findIndex(
      (block) =>
        block.sceneId === UPPER_ROAD_SCENE_ID && block.kind === "paragraph",
    );
    expect(healAt).toBeGreaterThan(-1);
    expect(roadAt).toBeGreaterThan(healAt);
    const tallPages = paginate(stream, 720, measure);
    const logIndex = tallPages.findIndex((page) =>
      page.blocks.some((block) => block.kind === "encounterHeal"),
    );
    const logPage = tallPages[logIndex];
    expect(logPage?.blocks.some((block) => block.kind === "encounterHeal")).toBe(
      true,
    );
    expect(
      logPage?.blocks.some(
        (block) =>
          block.sceneId === UPPER_ROAD_SCENE_ID && block.kind === "heading",
      ),
    ).toBe(false);
    const roadFollows =
      logPage?.blocks.some(
        (block) =>
          block.kind === "paragraph" && block.sceneId === UPPER_ROAD_SCENE_ID,
      ) ||
      (tallPages[logIndex + 1]?.blocks[0]?.kind === "paragraph" &&
        tallPages[logIndex + 1]?.blocks[0]?.sceneId === UPPER_ROAD_SCENE_ID);
    expect(roadFollows).toBe(true);
    const skipped = toRoad(injured);
    expect(skipped.encounter?.careUsed).toEqual([]);
    expect(buildStream(skipped).some((block) => block.kind === "encounterHeal")).toBe(
      true,
    );
    const ignored = reduce(skipped, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "kalian",
    });
    expect(ignored.health).toBe(skipped.health);
    expect(ignored.inventory.herbal_kit).toBe(skipped.inventory.herbal_kit);
  });
});
