import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import { A1A_TEXT } from "@/content/a1a";
import { reduce } from "./game";
import { serialize, readSave } from "./persistence";
import { revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";
import {
  a1aDerenConsequence,
  a1aFollowParagraphs,
  encounterFollowParagraphs,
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
  state = reduce(state, { type: "choose", choiceId: "choose_a" });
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
  "trail_food",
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
    expect(a1aDerenConsequence(state.encounter!)).toBe(A1A_TEXT.ditchHold);
    expect(encounterFollowParagraphs(state)).not.toContain(A1A_TEXT.ditchHold);
    expect(encounterFollowParagraphs(state)).toContain(A1A_TEXT.ditchIntro);
    expect(A1A_TEXT.ditchIntro).not.toContain("ботушът");
    const blocked = reduce(state, { type: "encounterSelect", guardId: "g2" });
    expect(blocked.encounter?.selectedTarget).toBeNull();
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
    expect(encounterFollowParagraphs(state)).not.toContain(A1A_TEXT.ditchHoldAfter);
    state = reduce(state, { type: "encounterReveal" });
    expect(a1aFollowParagraphs(state)).toContain(A1A_TEXT.ditchHoldAfter);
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
    const food = reduce(
      { ...state, health: 20 },
      { type: "encounterHeal", itemId: "trail_food", target: "kalian" },
    );
    expect(food.health).toBe(24);
    expect(food.foodUsedThisTravel).toBe(true);
    const foodAgain = reduce(food, {
      type: "encounterHeal",
      itemId: "trail_food",
      target: "kalian",
    });
    expect(foodAgain.health).toBe(24);
    expect(foodAgain.inventory.trail_food ?? 0).toBe(0);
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

describe("other routes still work", () => {
  it("still opens B1 from the mill without spending a smoke vial", () => {
    let state = playToQuestion();
    state = reduce(state, { type: "choose", choiceId: "choose_b" });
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
