import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import { A1A_TEXT } from "@/content/a1a";
import { A1B_TEXT } from "@/content/a1b";
import { encounterMarkerLabel } from "@/content/combat";
import { reduce } from "./game";
import {
  a1aFollowParagraphs,
  a1bFollowParagraphs,
  encounterAftermathCursor,
  encounterAftermathStartIndex,
} from "./encounter";
import { serialize, readSave } from "./persistence";
import { paginate, type Measurer } from "./paginate";
import { buildStream, revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";
import { wordTokens } from "./words";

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
  expect(encounterMarkerLabel(state.encounter!)).toBe("Бой в избата · Победа");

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
    expect(state.encounter?.selectedTarget).toBe("g2");
    const ignored = reduce(state, { type: "encounterSelect", guardId: "g1" });
    expect(ignored.encounter?.selectedTarget).toBe("g2");
    const trapRound = reduce(state, { type: "encounterSelect", guardId: "g2" });
    const trapHit = reduce(trapRound, {
      type: "encounterResolve",
      random: faces(1, 6, 6),
    });
    expect(trapHit.encounter?.lastRound?.participants.map((entry) => entry.id)).toEqual(
      ["kalian", "g2"],
    );
    expect(trapHit.health).toBe(state.health - 3);
    expect(trapHit.encounter?.lastRound?.hits).toEqual([
      { from: "g2", to: "kalian", amount: 3 },
    ]);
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
    expect(a1bFollowParagraphs(state)[4]).toBe(A1B_TEXT.trapReturn);
    expect(a1bFollowParagraphs(state)).toContain(A1B_TEXT.trapWitness);
    expect(a1bFollowParagraphs(state)).toContain(A1B_TEXT.afterGuide);
    expect(a1bFollowParagraphs(state)).not.toContain(A1A_TEXT.shelterLive);
    assertMarkerBetween(state, A1B_TEXT.trap4, A1B_TEXT.trapReturn);
  });

  it("uses the shared round rule when both cellar guards are fighting", () => {
    let state = enterA1b(noTrap);
    state = reduce(state, { type: "choose", choiceId: "a1b_sword" });
    state = { ...state, health: 20 };
    state = reduce(state, { type: "encounterSelect", guardId: "g1" });
    state = reduce(state, { type: "encounterResolve", random: faces(1, 3) });
    state = reduce(state, { type: "encounterAdvance" });
    expect(state.encounter?.round).toBe(2);
    expect(state.encounter?.guards.g1.active).toBe(true);
    expect(state.encounter?.guards.g2.active).toBe(true);

    const bothHit = reduce(state, { type: "encounterSelect", guardId: "g1" });
    const crushed = reduce(bothHit, {
      type: "encounterResolve",
      random: faces(1, 6, 6),
    });
    expect(crushed.encounter?.lastRound?.hits).toEqual([
      { from: "g1", to: "kalian", amount: 3 },
      { from: "g2", to: "kalian", amount: 3 },
    ]);
    expect(crushed.health).toBe(14);
    expect(crushed.encounter?.lastRound?.kalianHp).toEqual({
      before: 20,
      after: 14,
    });
    expect(crushed.encounter?.guards.g1.hp).toBe(8);
    expect(crushed.encounter?.guards.g2.hp).toBe(8);

    const split = reduce(state, { type: "encounterSelect", guardId: "g1" });
    const clash = reduce(split, {
      type: "encounterResolve",
      random: faces(3, 1, 6),
    });
    expect(clash.encounter?.lastRound?.hits).toEqual([
      { from: "kalian", to: "g1", amount: 4 },
      { from: "g2", to: "kalian", amount: 3 },
    ]);
    expect(clash.health).toBe(17);
    expect(clash.encounter?.guards.g1.hp).toBe(4);
    expect(clash.encounter?.guards.g2.hp).toBe(8);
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
    expect(a1bFollowParagraphs(state)[3]).toBe(A1B_TEXT.swordReturn);
    expect(a1bFollowParagraphs(state)).toContain(A1B_TEXT.afterShelter);
    expect(a1bFollowParagraphs(state)).not.toContain(A1B_TEXT.trapWitness);
    assertMarkerBetween(state, A1B_TEXT.sword3, A1B_TEXT.swordReturn);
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
