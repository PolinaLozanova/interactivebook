import { describe, expect, it } from "vitest";
import { B1B_TEXT } from "@/content/b1b";
import { KILNS_SCENE_ID, KILNS_TEXT, kilnsParagraphs } from "@/content/kilns";
import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { reduce } from "./game";
import { paginate, type Measurer } from "./paginate";
import { parseSave, serialize } from "./persistence";
import { buildStream, revealLinearContinuations } from "./reading";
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

function playToB1(items = CATALOG.slice(0, 6).map((item) => item.id)) {
  let state = revealLinearContinuations(createInitialState());
  state = reduce(state, { type: "choose", choiceId: "choose_b" });
  state = packItems(state, items);
  return reduce(state, { type: "choose", choiceId: "b1" });
}

function openHatch() {
  return reduce(playToB1(), { type: "choose", choiceId: "b1b" });
}

function openStrike(die: number) {
  let state = reduce(openHatch(), { type: "choose", choiceId: "b1b_strike" });
  state = reduce(state, { type: "encounterDeren", random: faces(die) });
  return reduce(state, { type: "encounterBegin" });
}

function openWait(die: number) {
  const state = reduce(openHatch(), { type: "choose", choiceId: "b1b_wait" });
  return reduce(state, { type: "encounterDeren", random: faces(die) });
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

const service = [
  "Към боя",
  "Бележка няма",
  "Продължи с",
  "Условия за изпълнение",
  "Боят е с един противник",
  "Не я прибавяй отново",
];

describe("B1b hatch", () => {
  it("keeps service lines out of the hatch approach", () => {
    const hatch = paragraphsOf(openHatch(), "b1b");
    expect(hatch[0]).toContain("слизаш по брега на ръкава");
    expect(hatch).toContain("Как ще постъпиш?");
    expect(hatch.join("\n")).not.toContain("пълномощното");
    for (const line of service) {
      expect(hatch.join("\n")).not.toContain(line);
    }
  });

  it("takes papers quietly on wait 4-6, skips the note, and uses the first kiln appearance", () => {
    let state = openWait(6);
    expect(state.encounter?.branch).toBe("quiet");
    expect(state.encounter?.phase).toBe("combat");
    expect(state.visited).not.toContain(KILNS_SCENE_ID);
    state = reduce(state, { type: "encounterBegin" });
    expect(state.encounter?.phase).toBe("victory");
    const wait = paragraphsOf(state, "b1b_wait");
    expect(wait).toEqual(expect.arrayContaining([...B1B_TEXT.waitHigh]));
    expect(wait).toEqual(expect.arrayContaining([...B1B_TEXT.papersFound]));
    expect(wait).toContain(B1B_TEXT.hatchExit);
    expect(wait).not.toContain(B1B_TEXT.note);
    expect(wait).not.toContain(B1B_TEXT.leaveYard);
    expect(state.questItems).toEqual(
      expect.arrayContaining([
        "mill_receipt",
        "mill_waybill",
        "mill_orven_order",
      ]),
    );
    expect(state.questItems).not.toContain("mill_envoy_note");
    expect(state.visited).toContain(KILNS_SCENE_ID);
    expect(kilnsParagraphs(state)).toContain(KILNS_TEXT.appearFirst);
    expect(kilnsParagraphs(state)).not.toContain(KILNS_TEXT.appearNote);
    expect(
      allParagraphs(state).filter((line) => line === KILNS_TEXT.opening),
    ).toHaveLength(1);
    for (const line of service) {
      expect(allParagraphs(state).join("\n")).not.toContain(line);
    }
  });

  it("fights at the stairs on wait 1-3 and grants the note without the bag papers", () => {
    let state = reduce(openWait(2), { type: "encounterBegin" });
    state = winFight(state);
    state = reduce(state, { type: "encounterReveal" });
    const wait = paragraphsOf(state, "b1b_wait");
    expect(wait).toEqual(expect.arrayContaining([...B1B_TEXT.waitLow]));
    expect(wait).toContain(B1B_TEXT.note);
    expect(wait).toEqual(expect.arrayContaining([...B1B_TEXT.papersPartial]));
    expect(wait).toContain(B1B_TEXT.leaveYard);
    expect(wait).not.toContain(B1B_TEXT.hatchExit);
    expect(state.questItems).toContain("mill_envoy_note");
    expect(state.questItems).not.toContain("mill_waybill");
    expect(state.visited).toContain(KILNS_SCENE_ID);
    expect(kilnsParagraphs(state)).toContain(KILNS_TEXT.appearNote);
  });

  it("keeps Sevar after strike 4-6 and offers both exits", () => {
    let state = winFight(openStrike(6));
    expect(state.encounter?.branch).toBe("hold");
    state = reduce(state, { type: "encounterReveal" });
    const strikeText = paragraphsOf(state, "b1b_strike");
    expect(strikeText).toEqual(expect.arrayContaining([...B1B_TEXT.strikeHigh]));
    expect(strikeText).toContain(B1B_TEXT.note);
    expect(strikeText).toEqual(expect.arrayContaining([...B1B_TEXT.holdBag]));
    expect(strikeText).toContain(B1B_TEXT.how);
    expect(strikeText).not.toContain(B1B_TEXT.leaveYard);
    expect(state.questItems).toEqual(
      expect.arrayContaining([
        "mill_receipt",
        "mill_envoy_note",
        "mill_waybill",
        "mill_orven_order",
      ]),
    );

    const asked = reduce(state, { type: "choose", choiceId: "b1b_ask" });
    expect(asked.flags).toContain("orven_sent_envoy");
    expect(paragraphsOf(asked, "b1b_strike")).toEqual(
      expect.arrayContaining([...B1B_TEXT.sevarTalk, ...B1B_TEXT.toKilns]),
    );
    expect(paragraphsOf(asked, "b1b_strike").join("\n")).toContain(
      "Ще заключа отпред",
    );
    expect(asked.visited).toContain(KILNS_SCENE_ID);

    const direct = reduce(state, { type: "choose", choiceId: "b1b_kilns" });
    expect(direct.flags).not.toContain("orven_sent_envoy");
    expect(paragraphsOf(direct, "b1b_strike")).toContain(B1B_TEXT.leaveYard);
    expect(direct.visited).toContain(KILNS_SCENE_ID);
  });

  it("saves the bag with the hatch smoke vial and spends it before combat", () => {
    const items = [
      "herbal_kit",
      "signal_flare",
      "smoke_vial",
      "fire_mix",
      "rope_hook",
      "lockpicks",
    ];
    let state = reduce(playToB1(items), { type: "choose", choiceId: "b1b" });
    const before = state.inventory.smoke_vial ?? 0;
    state = reduce(state, { type: "choose", choiceId: "b1b_smoke" });
    expect(state.inventory.smoke_vial ?? 0).toBe(before - 1);
    expect(state.flags).toContain("mill_bag_saved");
    expect(state.encounter?.combatStarted).toBe(true);
    state = winFight(state);
    state = reduce(state, { type: "encounterReveal" });
    const smoke = paragraphsOf(state, "b1b_smoke");
    expect(smoke).toEqual(
      expect.arrayContaining([
        ...B1B_TEXT.smoke,
        ...B1B_TEXT.savedBag,
        ...B1B_TEXT.papersFound,
      ]),
    );
    expect(smoke).not.toContain(B1B_TEXT.how);
    expect(state.questItems).toEqual(
      expect.arrayContaining(["mill_waybill", "mill_orven_order", "mill_envoy_note"]),
    );
    expect(state.visited).toContain(KILNS_SCENE_ID);
  });

  it("does not spend a missing smoke vial", () => {
    const items = [
      "herbal_kit",
      "signal_flare",
      "fire_mix",
      "rope_hook",
      "lockpicks",
      "signal_flare",
    ];
    const hatch = reduce(playToB1(items), { type: "choose", choiceId: "b1b" });
    const blocked = reduce(hatch, { type: "choose", choiceId: "b1b_smoke" });
    expect(blocked.sceneId).toBe("b1b");
    expect(blocked.encounter).toBeNull();
  });

  it("ends at the mill on defeat", () => {
    let state = openStrike(6);
    state = { ...state, health: 3 };
    state = strike(state, [1, 6]);
    const revealed = reduce(state, { type: "encounterReveal" });
    expect(revealed.encounter?.phase).toBe("defeat");
    expect(paragraphsOf(revealed, "b1b_strike")).toContain(B1B_TEXT.defeatRoom);
    expect(revealed.visited).not.toContain(KILNS_SCENE_ID);
    expect(revealed.questItems).not.toContain("mill_receipt");
  });

  it("reloads the hatch fight and keeps kiln choices unpublished", () => {
    let state = winFight(openStrike(6));
    state = reduce(state, { type: "encounterReveal" });
    const saved = parseSave(JSON.stringify(serialize(state)));
    expect(saved?.state.encounter?.id).toBe("b1b_strike");
    expect(paragraphsOf(saved!.state, "b1b_strike")).toEqual(
      paragraphsOf(state, "b1b_strike"),
    );
    const kilns = reduce(state, { type: "choose", choiceId: "b1b_kilns" });
    expect(
      SCENE_BY_ID.kilns?.choices?.every((choice) => choice.unwritten),
    ).toBe(true);
    expect(kilns.unwrittenChoice).toBeNull();
  });

  it("keeps the hatch prompt with the three actions and auto-picks the mill fight", () => {
    const hatch = openHatch();
    const stream = buildStream(hatch);
    const prompt = stream.findIndex(
      (block) =>
        block.kind === "paragraph" &&
        "text" in block &&
        block.text === "Как ще постъпиш?" &&
        block.sceneId === "b1b",
    );
    expect(stream[prompt + 1]?.kind).toBe("choices");
    expect(stream[prompt + 1]?.sceneId).toBe("b1b");
    const pages = paginate(stream, 520, measure);
    const choicePage = pages.find((page) =>
      page.blocks.some((block) => block.kind === "choices" && block.sceneId === "b1b"),
    );
    expect(
      choicePage?.blocks.some(
        (block) =>
          block.kind === "paragraph" &&
          "text" in block &&
          block.text === "Как ще постъпиш?",
      ),
    ).toBe(true);

    const ready = openStrike(6);
    expect(ready.encounter?.selectedTarget).toBe("g1");
    expect(ready.encounter?.guards.g2.active).toBe(false);
  });

  it("places fight text around the combat marker and Sevar choices after a hold win", () => {
    let state = winFight(openStrike(6));
    state = reduce(state, { type: "encounterReveal" });
    const stream = buildStream(state);
    const marker = stream.findIndex(
      (block) => block.kind === "encounter" && block.sceneId === "b1b_strike",
    );
    const before = stream[marker - 1];
    const after = stream[marker + 1];
    expect(before && "text" in before ? before.text : "").toBe(
      B1B_TEXT.strikeHigh[0],
    );
    expect(after && "text" in after ? after.text : "").toBe(B1B_TEXT.afterRoom[0]);
    const how = stream.findIndex(
      (block) =>
        block.kind === "paragraph" &&
        "text" in block &&
        block.text === B1B_TEXT.how &&
        block.sceneId === "b1b_strike",
    );
    expect(stream[how + 1]?.kind).toBe("choices");
    const pages = paginate(stream, 520, measure);
    const markerPage = pages.findIndex((page) =>
      page.blocks.some((block) => block.kind === "encounter"),
    );
    const aftermathOnReturn =
      pages[markerPage]?.blocks.some(
        (block) =>
          block.kind === "paragraph" &&
          "text" in block &&
          block.text === B1B_TEXT.afterRoom[0],
      ) ||
      pages[markerPage + 1]?.blocks[0]?.kind === "paragraph";
    expect(aftermathOnReturn).toBe(true);
  });
});
