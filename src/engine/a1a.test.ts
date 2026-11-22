import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import { A1A_TEXT } from "@/content/a1a";
import { encounterMarkerLabel, visibleGuardIds } from "@/content/combat";
import { reduce } from "./game";
import { serialize, readSave } from "./persistence";
import { paginate, type Measurer } from "./paginate";
import { buildStream, revealLinearContinuations, stateForReread } from "./reading";
import { createInitialState } from "./state";
import { wordTokens } from "./words";
import {
  a1aDerenConsequence,
  a1aFollowParagraphs,
  encounterAftermathCursor,
  encounterAftermathStartIndex,
  encounterFollowParagraphs,
  livingActive,
} from "./encounter";

function faces(...dice: number[]) {
  let index = 0;
  return () => ((dice[index++] ?? 1) - 0.5) / 6;
}

function playToQuestion() {
  return revealLinearContinuations(createInitialState());
}

function packItems(state: ReturnType<typeof createInitialState>, ids: string[]) {
  let next = state;
  for (const id of ids) {
    next = reduce(next, { type: "draft", itemId: id, delta: 1 });
  }
  return reduce(next, { type: "confirmLoadout" });
}

function playToA1(ids: string[]) {
  let state = playToQuestion();
  state = legacyRouteFixture("choose_a");
  state = packItems(state, ids);
  return reduce(state, { type: "choose", choiceId: "a1" });
}

const withSmoke = [
  "herbal_kit",
  "antidote",
  "smoke_vial",
  "fire_mix",
  "rope_hook",
  "lockpicks",
];
const twoSmoke = [
  "herbal_kit",
  "signal_flare",
  "smoke_vial",
  "smoke_vial",
  "rope_hook",
  "lockpicks",
];
const noSmoke = [
  "herbal_kit",
  "antidote",
  "fire_mix",
  "rope_hook",
  "lockpicks",
  "leg_trap",
];

function enterA1a(ids = withSmoke) {
  return reduce(playToA1(ids), { type: "choose", choiceId: "a1a" });
}

function takeDitch(state: ReturnType<typeof createInitialState>, die: number) {
  let next = reduce(state, { type: "choose", choiceId: "a1a_ditch" });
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

describe("A1a smoke and alarm", () => {
  it("does not open A1a without a smoke vial", () => {
    const state = playToA1(noSmoke);
    const blocked = reduce(state, { type: "choose", choiceId: "a1a" });
    expect(blocked.sceneId).toBe("a1");
    expect(blocked.inventory.smoke_vial ?? 0).toBe(0);
    expect(blocked.flags).not.toContain("hut_alarm");
  });

  it("spends exactly one vial and records the hut alarm", () => {
    const state = enterA1a(twoSmoke);
    expect(state.sceneId).toBe("a1a");
    expect(state.inventory.smoke_vial).toBe(1);
    expect(state.flags).toContain("hut_alarm");
    expect(state.flags).toContain("kiln_lead");
    const again = reduce(state, { type: "choose", choiceId: "a1a" });
    expect(again.inventory.smoke_vial).toBe(1);
  });
});

describe("A1a Deren and guards", () => {
  it("removes guard 2 from the fight on a high Deren roll", () => {
    let state = takeDitch(enterA1a(), 5);
    expect(state.encounter?.derenRoll).toBe(5);
    expect(state.encounter?.derenStatus).toBe("original");
    expect(state.encounter?.guards.g2.held).toBe(true);
    expect(state.encounter?.guards.g2.active).toBe(false);
    expect(state.encounter?.guards.g2.joinsAtRound).toBeNull();
    expect(state.encounter?.guards.g2.hp).toBe(0);
    expect(visibleGuardIds(state.encounter!)).toEqual(["g1"]);
    expect(a1aDerenConsequence(state.encounter!)).toBe(A1A_TEXT.ditchHold);
    expect(encounterFollowParagraphs(state)).not.toContain(A1A_TEXT.ditchHold);
    expect(encounterFollowParagraphs(state)).toContain(A1A_TEXT.ditchIntro);
    expect(A1A_TEXT.ditchIntro).not.toContain("ботушът");
    expect(state.encounter?.selectedTarget).toBe("g1");
    const blocked = reduce(state, { type: "encounterSelect", guardId: "g2" });
    expect(blocked.encounter?.selectedTarget).toBe("g1");
    state = killGuard(state, "g1");
    expect(state.encounter?.phase).toBe("combat");
    expect(state.encounter?.round).toBe(1);
    expect(state.encounter?.lastRound?.participants.some((entry) => entry.id === "g2")).toBe(
      false,
    );
    state = killGuard(state, "g1");
    expect(state.encounter?.phase).toBe("victory");
    expect(state.encounter?.guards.g2.active).toBe(false);
    expect(state.encounter?.guards.g2.held).toBe(true);
    expect(encounterFollowParagraphs(state)).not.toContain(A1A_TEXT.ditchHoldAfter[0]);
    state = reduce(state, { type: "encounterReveal" });
    const follow = a1aFollowParagraphs(state);
    expect(A1A_TEXT.ditchHoldAfter.every((line) => follow.includes(line))).toBe(true);
    expect(follow.filter((line) => line === A1A_TEXT.shelterLive)).toHaveLength(1);
    expect(follow.join(" ")).not.toContain("След победата издърпваш Дерен от рова");
  });

  it("wounds Deren on 2–3 and brings guard 2 in round 2", () => {
    let state = takeDitch(enterA1a(), 2);
    expect(state.encounter?.derenStatus).toBe("new_injury");
    expect(state.flags).toContain("deren_new_injury");
    state = killGuard(state, "g1");
    expect(state.encounter?.round).toBe(1);
    expect(state.encounter?.guards.g2.active).toBe(false);
    state = killGuard(state, "g1");
    expect(state.encounter?.phase).toBe("combat");
    expect(state.encounter?.round).toBe(2);
    expect(state.encounter?.guards.g2.active).toBe(true);
  });

  it("kills Deren on a 1 and still brings guard 2 in round 2", () => {
    let state = takeDitch(enterA1a(), 1);
    expect(state.encounter?.derenStatus).toBe("dead");
    expect(state.flags).toContain("deren_dead");
    expect(a1aDerenConsequence(state.encounter!)).toBe(A1A_TEXT.ditchDeath);
    expect(encounterFollowParagraphs(state)).not.toContain(A1A_TEXT.ditchDeathAfter);
    state = killGuard(state, "g1");
    state = killGuard(state, "g1");
    expect(state.encounter?.guards.g2.active).toBe(true);
  });

  it("does not roll for Deren at the woodpile", () => {
    let state = enterA1a();
    state = reduce(state, {
      type: "choose",
      choiceId: "a1a_woodpile",
      random: faces(1),
    });
    expect(state.encounter?.derenRoll).toBeUndefined();
    expect(state.encounter?.derenStatus).toBe("original");
    expect(state.encounter?.guards.g2.held).toBe(false);
    state = killGuard(state, "g1");
    state = killGuard(state, "g1", [1]);
    expect(state.encounter?.round).toBe(2);
    expect(state.encounter?.guards.g2.active).toBe(true);
  });
});

describe("A1a combat targeting", () => {
  it("auto-selects the first woodpile guard, clears when the second joins, then auto-selects the last remaining", () => {
    let state = enterA1a();
    state = reduce(state, { type: "choose", choiceId: "a1a_woodpile" });
    expect(livingActive(state.encounter!)).toEqual(["g1"]);
    expect(state.encounter?.selectedTarget).toBe("g1");
    expect(state.encounter?.guards.g2.active).toBe(false);
    state = killGuard(state, "g1");
    state = reduce(state, { type: "encounterAdvance" });
    expect(state.encounter?.round).toBe(2);
    expect(livingActive(state.encounter!)).toEqual(["g1", "g2"]);
    expect(state.encounter?.selectedTarget).toBeNull();
    const skipped = reduce(state, {
      type: "encounterResolve",
      random: faces(6, 1, 1),
    });
    expect(skipped.encounter?.lastResolvedRound).toBe(1);
    expect(skipped.encounter?.guards.g1.hp).toBe(4);
    state = killGuard(state, "g1");
    expect(state.encounter?.guards.g1.hp).toBe(0);
    expect(state.encounter?.phase).toBe("combat");
    state = reduce(state, { type: "encounterAdvance" });
    expect(livingActive(state.encounter!)).toEqual(["g2"]);
    expect(state.encounter?.selectedTarget).toBe("g2");
    const saved = readSave(JSON.stringify(serialize({
      ...state,
      encounter: { ...state.encounter!, selectedTarget: null },
    })))!;
    expect(saved.encounter?.selectedTarget).toBe("g2");
  });
});

describe("A1a combat resolution", () => {
  it("applies ties and simultaneous hits without double-rolling", () => {
    let state = enterA1a();
    state = reduce(state, { type: "choose", choiceId: "a1a_woodpile" });
    state = { ...state, health: 10 };
    state = reduce(state, { type: "encounterSelect", guardId: "g1" });
    const tied = reduce(state, {
      type: "encounterResolve",
      random: faces(1, 3),
    });
    expect(tied.encounter?.lastRound?.participants[0]?.total).toBe(
      tied.encounter?.lastRound?.participants[1]?.total,
    );
    expect(tied.encounter?.lastRound?.hits).toEqual([]);
    expect(tied.health).toBe(10);
    expect(tied.encounter?.guards.g1.hp).toBe(8);
    const again = reduce(tied, {
      type: "encounterResolve",
      random: faces(6, 1),
    });
    expect(again.encounter?.guards.g1.hp).toBe(8);
    expect(again.health).toBe(10);

    let fight = enterA1a();
    fight = reduce(fight, { type: "choose", choiceId: "a1a_woodpile" });
    fight = { ...fight, health: 5 };
    fight = reduce(fight, { type: "encounterSelect", guardId: "g1" });
    fight = reduce(fight, { type: "encounterResolve", random: faces(6, 1) });
    expect(fight.encounter?.guards.g1.hp).toBe(4);
    expect(fight.health).toBe(5);
    fight = reduce(fight, { type: "encounterAdvance" });
    fight = reduce(fight, { type: "encounterSelect", guardId: "g1" });
    expect(fight.encounter?.round).toBe(2);
    expect(fight.encounter?.guards.g2.active).toBe(true);
    fight = reduce(fight, { type: "encounterResolve", random: faces(3, 1, 6) });
    expect(fight.encounter?.guards.g1.hp).toBe(0);
    expect(fight.health).toBe(2);
    expect(fight.encounter?.phase).toBe("combat");
    expect(fight.encounter?.lastRound?.hits).toEqual([
      { from: "kalian", to: "g1", amount: 4 },
      { from: "g2", to: "kalian", amount: 3 },
    ]);
  });

  it("lets both woodpile guards hit for 3 and deducts 6 life once", () => {
    let state = reduce(enterA1a(), { type: "choose", choiceId: "a1a_woodpile" });
    state = { ...state, health: 20 };
    state = reduce(state, { type: "encounterSelect", guardId: "g1" });
    state = reduce(state, { type: "encounterResolve", random: faces(1, 3) });
    state = reduce(state, { type: "encounterAdvance" });
    expect(state.encounter?.guards.g1.active).toBe(true);
    expect(state.encounter?.guards.g2.active).toBe(true);
    state = reduce(state, { type: "encounterSelect", guardId: "g1" });
    state = reduce(state, { type: "encounterResolve", random: faces(1, 6, 6) });
    expect(state.encounter?.lastRound?.hits).toEqual([
      { from: "g1", to: "kalian", amount: 3 },
      { from: "g2", to: "kalian", amount: 3 },
    ]);
    expect(state.health).toBe(14);
    expect(state.encounter?.lastRound?.kalianHp).toEqual({
      before: 20,
      after: 14,
    });
    expect(state.encounter?.guards.g1.hp).toBe(8);
    expect(state.encounter?.guards.g2.hp).toBe(8);
    expect(state.encounter?.lastRound?.participants).toHaveLength(3);
  });

  it("ends the run when Kalian reaches zero and wins when no living active guards remain", () => {
    let dead = takeDitch(enterA1a(), 6);
    dead = { ...dead, health: 3 };
    dead = reduce(dead, { type: "encounterSelect", guardId: "g1" });
    dead = reduce(dead, { type: "encounterResolve", random: faces(1, 6) });
    expect(dead.health).toBe(0);
    expect(dead.encounter?.phase).toBe("defeat");

    let win = takeDitch(enterA1a(), 6);
    win = killGuard(win, "g1");
    win = killGuard(win, "g1");
    expect(win.encounter?.phase).toBe("victory");
    expect(win.flags).toContain("kiln_lead");
  });
});

describe("A1a shelter and persistence", () => {
  it("heals Kalian with a cap and treats Deren without healing Kalian", () => {
    let state = takeDitch(enterA1a(twoSmoke), 2);
    state = killGuard(state, "g1");
    state = killGuard(state, "g1", [1]);
    state = killGuard(state, "g2");
    state = killGuard(state, "g2");
    expect(state.encounter?.phase).toBe("victory");
    state = { ...state, health: 22 };
    const afterKit = reduce(state, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "kalian",
    });
    expect(afterKit.health).toBe(24);
    expect(afterKit.inventory.herbal_kit ?? 0).toBe(0);
    const treat = reduce(state, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "deren",
    });
    expect(treat.health).toBe(22);
    expect(treat.encounter?.derenTreated).toBe(true);
    expect(treat.inventory.herbal_kit ?? 0).toBe(0);
    const cloth = reduce(state, { type: "encounterCloth" });
    expect(cloth.encounter?.clothAid).toBe(true);
    expect(cloth.health).toBe(22);
  });

  it("does not reroll a committed Deren or combat roll after reload", () => {
    let state = enterA1a();
    state = reduce(state, { type: "choose", choiceId: "a1a_ditch" });
    expect(state.encounter?.derenRoll).toBeUndefined();
    expect(state.encounter?.combatStarted).toBe(false);
    state = reduce(state, { type: "encounterDeren", random: faces(4) });
    expect(state.encounter?.derenRoll).toBe(4);
    expect(state.encounter?.combatStarted).toBe(false);
    const before = readSave(JSON.stringify(serialize(state)));
    expect(before?.encounter?.derenRoll).toBe(4);
    const rerolled = reduce(before!, {
      type: "encounterDeren",
      random: faces(1),
    });
    expect(rerolled.encounter?.derenRoll).toBe(4);
    expect(rerolled.encounter?.derenStatus).toBe("original");
    const againChoice = reduce(before!, {
      type: "choose",
      choiceId: "a1a_ditch",
      random: faces(1),
    });
    expect(againChoice.encounter?.derenRoll).toBe(4);

    state = reduce(state, { type: "encounterBegin" });
    let combat = reduce(state, { type: "encounterSelect", guardId: "g1" });
    const savedPick = readSave(JSON.stringify(serialize(combat)))!;
    expect(savedPick.encounter?.selectedTarget).toBe("g1");
    expect(savedPick.encounter?.lastResolvedRound).toBe(0);
    combat = reduce(savedPick, { type: "encounterResolve", random: faces(6, 1) });
    expect(combat.encounter?.guards.g1.hp).toBe(4);
    const savedHit = readSave(JSON.stringify(serialize(combat)))!;
    const twice = reduce(savedHit, { type: "encounterResolve", random: faces(6, 1) });
    expect(twice.encounter?.guards.g1.hp).toBe(4);
    expect(twice.health).toBe(combat.health);
    expect(savedHit.encounter?.rounds).toHaveLength(1);
    expect(savedHit.encounter?.aftermathRevealed).toBe(false);
  });
});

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

function paragraphAfterMarker(state: ReturnType<typeof createInitialState>) {
  const stream = buildStream(state);
  const marker = stream.findIndex((block) => block.kind === "encounter");
  return stream.slice(marker + 1).find((block) => block.kind === "paragraph") as
    | { text?: string; index?: number }
    | undefined;
}

function assertMarkerBetween(
  state: ReturnType<typeof createInitialState>,
  lastIntro: string,
  firstAftermath: string,
) {
  const stream = buildStream(state);
  const intro = stream.findIndex(
    (block) =>
      block.kind === "paragraph" && "text" in block && block.text === lastIntro,
  );
  const marker = stream.findIndex((block) => block.kind === "encounter");
  const after = stream.findIndex(
    (block) =>
      block.kind === "paragraph" &&
      "text" in block &&
      block.text === firstAftermath,
  );
  expect(intro).toBeGreaterThan(-1);
  expect(marker).toBeGreaterThan(intro);
  expect(after).toBeGreaterThan(marker);
  expect(encounterAftermathCursor(state)?.blockId).toBe("encounter");
  expect(paragraphAfterMarker(state)?.text).toBe(firstAftermath);
  expect(paragraphAfterMarker(state)?.index).toBe(
    encounterAftermathStartIndex(state),
  );

  for (const height of [200, 280, 360, 520, 720]) {
    const pages = paginate(stream, height, measure);
    const blocks = pages.flatMap((page) => page.blocks);
    const introIndex =
      stream[intro] && "index" in stream[intro] ? stream[intro].index : -1;
    const afterIndex =
      stream[after] && "index" in stream[after] ? stream[after].index : -1;
    const sceneId = state.encounter!.id;
    const markerPos = blocks.findIndex(
      (block) => block.kind === "encounter" && block.sceneId === sceneId,
    );
    let lastIntroPos = -1;
    for (let index = 0; index < markerPos; index += 1) {
      const block = blocks[index];
      if (
        block?.kind === "paragraph" &&
        block.sceneId === sceneId &&
        block.index === introIndex
      ) {
        lastIntroPos = index;
      }
    }
    const firstAfterPos = blocks.findIndex(
      (block, index) =>
        index > markerPos &&
        block.kind === "paragraph" &&
        block.sceneId === sceneId &&
        block.index === afterIndex,
    );
    expect(lastIntroPos).toBeGreaterThan(-1);
    expect(markerPos).toBeGreaterThan(lastIntroPos);
    expect(firstAfterPos).toBeGreaterThan(markerPos);
  }
}

describe("A1a reading flow", () => {
  it("keeps the resolved encounter available for rereading after another encounter starts", () => {
    const victory = reduce(
      killGuard(killGuard(takeDitch(enterA1a(), 5), "g1"), "g1"),
      { type: "encounterReveal" },
    );
    const next = reduce(
      { ...victory, sceneId: "a2a", visited: [...victory.visited, "a2a"] },
      { type: "choose", choiceId: "a2a_rescue" },
    );
    const reloaded = readSave(JSON.stringify(serialize(next)))!;
    expect(reloaded.encounter?.id).toBe("a2a");
    const past = stateForReread(reloaded, "a1a");
    expect(encounterMarkerLabel(past.encounter!)).toBe("Бой край хижата · Победа");
    expect(encounterFollowParagraphs(past)).toContain(A1A_TEXT.ditchHoldAfter[0]);
  });

  it("shows pre-combat prose before the combat button and keeps it after victory", () => {
    let state = reduce(enterA1a(), { type: "choose", choiceId: "a1a_ditch" });
    const before = buildStream(state).map((block) => block.kind);
    expect(buildStream(state).some((block) => block.kind === "paragraph" && "text" in block && block.text === A1A_TEXT.ditchIntro)).toBe(true);
    expect(before.lastIndexOf("encounter")).toBeGreaterThan(before.lastIndexOf("choices"));
    expect(before).not.toContain("unwritten");
    state = takeDitch(enterA1a(), 5);
    state = killGuard(state, "g1");
    state = killGuard(state, "g1");
    state = reduce(state, { type: "encounterReveal" });
    const stream = buildStream(state);
    const kinds = stream.map((block) => block.kind);
    const intro = stream.findIndex(
      (block) => block.kind === "paragraph" && "text" in block && block.text === A1A_TEXT.ditchIntro,
    );
    const after = stream.findIndex(
      (block) =>
        block.kind === "paragraph" &&
        "text" in block &&
        block.text === A1A_TEXT.ditchHoldAfter[0],
    );
    const marker = kinds.indexOf("encounter");
    expect(intro).toBeGreaterThan(-1);
    expect(marker).toBeGreaterThan(intro);
    expect(after).toBeGreaterThan(marker);
    expect(kinds).not.toContain("unwritten");
    expect(encounterAftermathCursor(state)?.blockId).toBe("encounter");
    expect(paragraphAfterMarker(state)?.text).toBe(A1A_TEXT.ditchHoldAfter[0]);
    expect(encounterMarkerLabel(state.encounter!)).toBe("Бой край хижата · Победа");
    const reloaded = readSave(JSON.stringify(serialize(state)))!;
    expect(buildStream(reloaded).some((block) => block.kind === "encounter")).toBe(
      true,
    );
  });

  it("opens the matching ditch aftermath for 4–6, 2–3, and 1", () => {
    const hold = reduce(
      killGuard(killGuard(takeDitch(enterA1a(), 6), "g1"), "g1"),
      { type: "encounterReveal" },
    );
    assertMarkerBetween(hold, A1A_TEXT.ditchIntro, A1A_TEXT.ditchHoldAfter[0]);
    expect(encounterFollowParagraphs(hold).indexOf(A1A_TEXT.ditchHoldAfter[0])).toBeLessThan(
      encounterFollowParagraphs(hold).indexOf(A1A_TEXT.shelterLive),
    );
    expect(visibleGuardIds(hold.encounter!)).toEqual(["g1"]);

    let wound = takeDitch(enterA1a(), 2);
    wound = killGuard(wound, "g1");
    wound = killGuard(wound, "g1", [1]);
    wound = killGuard(wound, "g2");
    wound = killGuard(wound, "g2");
    wound = reduce(wound, { type: "encounterReveal" });
    assertMarkerBetween(wound, A1A_TEXT.ditchIntro, A1A_TEXT.ditchWoundAfter);
    expect(a1aDerenConsequence(wound.encounter!)).toBe(A1A_TEXT.ditchWound);
    expect(A1A_TEXT.ditchWound).toContain(
      "Острието разрязва ръкава и порязва Дерен по предмишницата.",
    );
    expect(A1A_TEXT.ditchWoundAfter).toContain(
      "притиска раната на предмишницата си с длан",
    );
    expect(a1aFollowParagraphs(wound)).toEqual([
      A1A_TEXT.ditchIntro,
      A1A_TEXT.ditchWound,
      A1A_TEXT.ditchWoundAfter,
      A1A_TEXT.shelterLive,
    ]);
    const cloth = reduce(wound, { type: "encounterCloth" });
    expect(cloth.inventory).toEqual(wound.inventory);
    expect(a1aFollowParagraphs(cloth)).toEqual([
      A1A_TEXT.ditchIntro,
      A1A_TEXT.ditchWound,
      A1A_TEXT.ditchWoundAfter,
      A1A_TEXT.shelterLive,
      A1A_TEXT.shelterCloth,
    ]);
    expect(A1A_TEXT.shelterCloth).not.toContain("укритието");
    expect(a1aFollowParagraphs(cloth).filter((line) => line === A1A_TEXT.shelterLive)).toHaveLength(
      1,
    );

    let dead = takeDitch(enterA1a(), 1);
    dead = killGuard(dead, "g1");
    dead = killGuard(dead, "g1", [1]);
    dead = killGuard(dead, "g2");
    dead = killGuard(dead, "g2");
    dead = reduce(dead, { type: "encounterReveal" });
    assertMarkerBetween(dead, A1A_TEXT.ditchIntro, A1A_TEXT.ditchDeathAfter);
    expect(a1aFollowParagraphs(dead)).toContain(A1A_TEXT.shelterDead);
  });

  it("opens the woodpile return paragraph after victory", () => {
    let state = reduce(enterA1a(), { type: "choose", choiceId: "a1a_woodpile" });
    expect(encounterFollowParagraphs(state)).toEqual([
      A1A_TEXT.woodpileIntro,
      A1A_TEXT.woodpileFight,
    ]);
    state = killGuard(state, "g1");
    state = killGuard(state, "g1", [1]);
    state = killGuard(state, "g2");
    state = killGuard(state, "g2");
    state = reduce(state, { type: "encounterReveal" });
    assertMarkerBetween(
      state,
      A1A_TEXT.woodpileFight,
      A1A_TEXT.woodpileAfter,
    );
  });
});

describe("other routes still work", () => {
  it("still opens B1 from the mill without spending a smoke vial", () => {
    let state = playToQuestion();
    state = legacyRouteFixture("choose_b");
    state = packItems(
      state,
      CATALOG.slice(0, 6).map((item) => item.id),
    );
    state = reduce(state, { type: "choose", choiceId: "b1" });
    expect(state.sceneId).toBe("b1");
    expect(state.visited).not.toContain("a1a");
    expect(state.inventory.smoke_vial).toBe(1);
  });
});
