import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import { A1A_TEXT } from "@/content/a1a";
import { A1B_TEXT } from "@/content/a1b";
import { reduce } from "./game";
import { a1aFollowParagraphs, a1bFollowParagraphs } from "./encounter";
import { serialize, readSave } from "./persistence";
import { revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";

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

const withTrap = [
  "herbal_kit",
  "trail_food",
  "leg_trap",
  "fire_mix",
  "rope_hook",
  "lockpicks",
];
const twoTraps = [
  "herbal_kit",
  "trail_food",
  "leg_trap",
  "leg_trap",
  "rope_hook",
  "lockpicks",
];
const noTrap = [
  "herbal_kit",
  "antidote",
  "smoke_vial",
  "fire_mix",
  "rope_hook",
  "lockpicks",
];

function enterA1b(ids = withTrap) {
  return reduce(playToA1(ids), { type: "choose", choiceId: "a1b" });
}

function killGuard(
  state: ReturnType<typeof createInitialState>,
  guardId: "g1" | "g2",
  extraDice: number[] = [],
) {
  let next = state;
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

describe("A1b trap and sword choices", () => {
  it("opens A1b with or without a trap and spends one trap only on that choice", () => {
    const without = enterA1b(noTrap);
    expect(without.sceneId).toBe("a1b");
    expect(without.inventory.leg_trap ?? 0).toBe(0);
    const blocked = reduce(without, { type: "choose", choiceId: "a1b_trap" });
    expect(blocked.encounter).toBeNull();
    expect(blocked.decisions.some((entry) => entry.choiceId === "a1b_trap")).toBe(
      false,
    );

    const sword = reduce(without, { type: "choose", choiceId: "a1b_sword" });
    expect(sword.encounter?.branch).toBe("sword");
    expect(sword.inventory.leg_trap ?? 0).toBe(0);

    const withOne = enterA1b(twoTraps);
    expect(withOne.inventory.leg_trap).toBe(2);
    const trapped = reduce(withOne, { type: "choose", choiceId: "a1b_trap" });
    expect(trapped.inventory.leg_trap).toBe(1);
    expect(trapped.encounter?.branch).toBe("trap");
    expect(trapped.flags).toContain("guard_saw_kalian");
    const again = reduce(trapped, { type: "choose", choiceId: "a1b_trap" });
    expect(again.inventory.leg_trap).toBe(1);
  });
});

describe("A1b combat", () => {
  it("keeps the trapped first guard out of the fight and never recovers the trap", () => {
    let state = enterA1b();
    state = reduce(state, { type: "choose", choiceId: "a1b_trap" });
    expect(state.encounter?.guards.g1.trapped).toBe(true);
    expect(state.encounter?.guards.g1.active).toBe(false);
    expect(state.encounter?.guards.g1.hp).toBe(8);
    expect(state.encounter?.guards.g2.active).toBe(true);
    const ignored = reduce(state, { type: "encounterSelect", guardId: "g1" });
    expect(ignored.encounter?.selectedTarget).toBeNull();
    expect(a1bFollowParagraphs(state)).toEqual([
      A1B_TEXT.trap1,
      A1B_TEXT.trap2,
      A1B_TEXT.trap3,
      A1B_TEXT.trap4,
    ]);
    state = killGuard(state, "g2");
    state = killGuard(state, "g2");
    expect(state.encounter?.phase).toBe("victory");
    expect(state.encounter?.guards.g1.hp).toBe(8);
    expect(state.encounter?.guards.g1.trapped).toBe(true);
    expect(state.inventory.leg_trap ?? 0).toBe(0);
    expect(a1bFollowParagraphs(state)).not.toContain(A1B_TEXT.trapWitness);
    state = reduce(state, { type: "encounterReveal" });
    expect(a1bFollowParagraphs(state)).toContain(A1B_TEXT.trapWitness);
    expect(a1bFollowParagraphs(state)).toContain(A1B_TEXT.afterGuide);
    expect(a1bFollowParagraphs(state)).not.toContain(A1A_TEXT.shelterLive);
  });

  it("brings the second guard in round 2 on the sword path even if the first falls", () => {
    let state = enterA1b(noTrap);
    state = reduce(state, { type: "choose", choiceId: "a1b_sword" });
    expect(state.encounter?.derenRoll).toBeUndefined();
    expect(state.encounter?.derenStatus).toBe("original");
    expect(state.flags).not.toContain("deren_dead");
    expect(state.flags).not.toContain("guard_saw_kalian");
    state = killGuard(state, "g1");
    expect(state.encounter?.round).toBe(1);
    expect(state.encounter?.guards.g2.active).toBe(false);
    state = killGuard(state, "g1", [1]);
    expect(state.encounter?.phase).toBe("combat");
    expect(state.encounter?.round).toBe(2);
    expect(state.encounter?.guards.g2.active).toBe(true);
    expect(a1bFollowParagraphs(state)).toContain(A1B_TEXT.sword1);
    expect(a1bFollowParagraphs(state)).not.toContain(A1B_TEXT.trapWitness);
    state = killGuard(state, "g2");
    state = killGuard(state, "g2");
    expect(state.encounter?.phase).toBe("victory");
    expect(a1bFollowParagraphs(state)).not.toContain(A1B_TEXT.afterShelter);
    state = reduce(state, { type: "encounterReveal" });
    expect(a1bFollowParagraphs(state)).toContain(A1B_TEXT.afterShelter);
    expect(a1bFollowParagraphs(state)).not.toContain(A1B_TEXT.trapWitness);
  });

  it("ends the run at zero HP and heals Kalian after a win", () => {
    let dead = enterA1b(noTrap);
    dead = reduce(dead, { type: "choose", choiceId: "a1b_sword" });
    dead = { ...dead, health: 3 };
    dead = reduce(dead, { type: "encounterSelect", guardId: "g1" });
    dead = reduce(dead, { type: "encounterResolve", random: faces(1, 6) });
    expect(dead.health).toBe(0);
    expect(dead.encounter?.phase).toBe("defeat");

    let win = enterA1b();
    win = reduce(win, { type: "choose", choiceId: "a1b_trap" });
    win = killGuard(win, "g2");
    win = killGuard(win, "g2");
    win = { ...win, health: 20 };
    const herbal = reduce(win, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "kalian",
    });
    expect(herbal.health).toBe(24);
    const food = reduce(win, {
      type: "encounterHeal",
      itemId: "trail_food",
      target: "kalian",
    });
    expect(food.health).toBe(24);
    expect(food.foodUsedThisTravel).toBe(true);
    const treat = reduce(win, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "deren",
    });
    expect(treat.health).toBe(20);
    expect(treat.encounter?.derenTreated).toBe(false);
  });

  it("does not replay a committed trap or combat roll after reload", () => {
    let state = enterA1b(twoTraps);
    state = reduce(state, { type: "choose", choiceId: "a1b_trap" });
    expect(state.inventory.leg_trap).toBe(1);
    const loaded = readSave(JSON.stringify(serialize(state)))!;
    const again = reduce(loaded, { type: "choose", choiceId: "a1b_trap" });
    expect(again.inventory.leg_trap).toBe(1);
    expect(again.encounter?.guards.g1.trapped).toBe(true);

    let combat = reduce(state, { type: "encounterSelect", guardId: "g2" });
    const savedPick = readSave(JSON.stringify(serialize(combat)))!;
    combat = reduce(savedPick, { type: "encounterResolve", random: faces(6, 1) });
    expect(combat.encounter?.guards.g2.hp).toBe(4);
    const savedHit = readSave(JSON.stringify(serialize(combat)))!;
    const twice = reduce(savedHit, { type: "encounterResolve", random: faces(6, 1) });
    expect(twice.encounter?.guards.g2.hp).toBe(4);
  });
});

describe("A1a still works after A1b", () => {
  it("still spends one smoke vial and can hold the second guard", () => {
    let state = playToA1(noTrap);
    state = reduce(state, { type: "choose", choiceId: "a1a" });
    expect(state.sceneId).toBe("a1a");
    expect(state.inventory.smoke_vial ?? 0).toBe(0);
    state = reduce(state, { type: "choose", choiceId: "a1a_ditch" });
    state = reduce(state, { type: "encounterDeren", random: faces(5) });
    expect(state.encounter?.id).toBe("a1a");
    expect(state.encounter?.guards.g2.held).toBe(true);
    expect(a1aFollowParagraphs(state)).toContain(A1A_TEXT.ditchHold);
    expect(CATALOG).toHaveLength(10);
  });
});
