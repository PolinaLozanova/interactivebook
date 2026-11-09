import { describe, expect, it } from "vitest";
import { A1A_TEXT } from "@/content/a1a";
import { A1C_TEXT } from "@/content/a1c";
import { encounterMarkerLabel } from "@/content/combat";
import { UI } from "@/content/ui";
import { CATALOG } from "@/content/items";
import { reduce } from "./game";
import {
  a1cAftermathParagraphs,
  a1cFollowParagraphs,
  encounterAftermathCursor,
  encounterFollowParagraphs,
  livingActive,
  preCombatParagraphs,
} from "./encounter";
import { serialize, readSave } from "./persistence";
import { buildStream, revealLinearContinuations } from "./reading";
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

function playToA1() {
  let state = revealLinearContinuations(createInitialState());
  state = reduce(state, { type: "choose", choiceId: "choose_a" });
  state = packItems(
    state,
    CATALOG.slice(0, 6).map((item) => item.id),
  );
  return reduce(state, { type: "choose", choiceId: "a1" });
}

function enterA1c() {
  return reduce(playToA1(), { type: "choose", choiceId: "a1c" });
}

function takeRasp() {
  return reduce(enterA1c(), { type: "choose", choiceId: "a1c_rasp" });
}

function takeSword(die: number) {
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

function firstAftermath(state: ReturnType<typeof createInitialState>) {
  const stream = buildStream(state);
  const marker = stream.findIndex((block) => block.kind === "encounter");
  return stream.slice(marker + 1).find((block) => block.kind === "paragraph") as
    | { text?: string }
    | undefined;
}

describe("A1c opening", () => {
  it("opens from A1 without spending inventory and offers rasp or sword", () => {
    const room = enterA1c();
    expect(room.sceneId).toBe("a1c");
    expect(room.flags).toContain("hut_alarm");
    expect(room.encounter).toBeNull();
    expect(buildStream(room).some((block) => block.kind === "encounter")).toBe(
      false,
    );
    const rasp = takeRasp();
    expect(rasp.encounter?.id).toBe("a1c");
    expect(rasp.encounter?.branch).toBe("rasp");
    expect(rasp.encounter?.combatStarted).toBe(true);
    expect(rasp.inventory).toEqual(room.inventory);
    expect(encounterFollowParagraphs(rasp)).toEqual([...A1C_TEXT.raspIntro]);
    const again = reduce(rasp, { type: "choose", choiceId: "a1c_sword" });
    expect(again.encounter?.branch).toBe("rasp");
  });
});

describe("A1c targeting", () => {
  it("auto-selects the first guard while the second waits, then clears when he joins", () => {
    const rasp = takeRasp();
    expect(livingActive(rasp.encounter!)).toEqual(["g1"]);
    expect(rasp.encounter?.selectedTarget).toBe("g1");
    expect(rasp.encounter?.guards.g2.active).toBe(false);
    const rolled = reduce(rasp, {
      type: "encounterResolve",
      random: faces(6, 1),
    });
    expect(rolled.encounter?.guards.g1.hp).toBe(4);
    expect(rolled.encounter?.lastRound?.participants.map((entry) => entry.id)).toEqual(
      ["kalian", "g1"],
    );

    const saved = readSave(
      JSON.stringify(
        serialize({
          ...rasp,
          encounter: { ...rasp.encounter!, selectedTarget: null },
        }),
      ),
    )!;
    expect(saved.encounter?.selectedTarget).toBe("g1");

    let state = rolled;
    state = reduce(state, { type: "encounterAdvance" });
    expect(state.encounter?.selectedTarget).toBe("g1");
    state = reduce(state, { type: "encounterResolve", random: faces(1, 3) });
    state = reduce(state, { type: "encounterAdvance" });
    expect(state.encounter?.round).toBe(3);
    expect(livingActive(state.encounter!)).toEqual(["g1", "g2"]);
    expect(state.encounter?.selectedTarget).toBeNull();
    const blocked = reduce(state, {
      type: "encounterResolve",
      random: faces(6, 1, 1),
    });
    expect(blocked.encounter?.lastResolvedRound).toBe(2);
    expect(blocked.encounter?.selectedTarget).toBeNull();
    state = reduce(state, { type: "encounterSelect", guardId: "g1" });
    expect(state.encounter?.selectedTarget).toBe("g1");
  });

  it("requires a manual target when both sword guards act from round 1", () => {
    const state = takeSword(5);
    expect(livingActive(state.encounter!)).toEqual(["g1", "g2"]);
    expect(state.encounter?.selectedTarget).toBeNull();
    const skipped = reduce(state, {
      type: "encounterResolve",
      random: faces(6, 1, 1),
    });
    expect(skipped.encounter?.lastRound).toBeNull();
    expect(skipped.encounter?.selectedTarget).toBeNull();
  });
});

describe("A1c iron rasp", () => {
  it("ends in round 1 or 2 while the second guard is still outside", () => {
    let round1 = takeRasp();
    round1 = { ...round1, encounter: round1.encounter && {
      ...round1.encounter,
      guards: {
        ...round1.encounter.guards,
        g1: { ...round1.encounter.guards.g1, hp: 4 },
      },
    } };
    round1 = killGuard(round1, "g1");
    expect(round1.encounter?.round).toBe(1);
    expect(round1.encounter?.phase).toBe("victory");
    expect(round1.encounter?.guards.g2.active).toBe(false);
    const early = reduce(round1, { type: "encounterReveal" });
    expect(a1cAftermathParagraphs(early)).toEqual([...A1C_TEXT.raspEarly]);
    expect(firstAftermath(early)?.text).toBe(A1C_TEXT.raspEarly[0]);
    expect(encounterMarkerLabel(early.encounter!)).toBe("Бой в избата · Победа");

    let round2 = takeRasp();
    round2 = killGuard(round2, "g1");
    expect(round2.encounter?.phase).toBe("combat");
    round2 = killGuard(round2, "g1");
    expect(round2.encounter?.round).toBe(2);
    expect(round2.encounter?.phase).toBe("victory");
    expect(round2.encounter?.guards.g2.active).toBe(false);
    expect(
      round2.encounter?.rounds.some((round) =>
        round.participants.some((entry) => entry.id === "g2"),
      ),
    ).toBe(false);
    const revealed = reduce(round2, { type: "encounterReveal" });
    expect(a1cAftermathParagraphs(revealed)).toEqual([...A1C_TEXT.raspEarly]);
    expect(a1cAftermathParagraphs(revealed)).not.toContain(A1C_TEXT.raspBoth[0]);
  });

  it("lets the second guard roll and hit immediately in round 3", () => {
    let state = takeRasp();
    state = reduce(state, { type: "encounterSelect", guardId: "g1" });
    state = reduce(state, { type: "encounterResolve", random: faces(1, 3) });
    state = reduce(state, { type: "encounterAdvance" });
    state = reduce(state, { type: "encounterSelect", guardId: "g1" });
    state = reduce(state, { type: "encounterResolve", random: faces(1, 3) });
    state = reduce(state, { type: "encounterAdvance" });
    expect(state.encounter?.round).toBe(3);
    expect(state.encounter?.guards.g2.active).toBe(true);
    state = { ...state, health: 20 };
    state = reduce(state, { type: "encounterSelect", guardId: "g1" });
    state = reduce(state, { type: "encounterResolve", random: faces(3, 1, 6) });
    expect(state.encounter?.lastRound?.participants.map((entry) => entry.id)).toEqual(
      ["kalian", "g1", "g2"],
    );
    expect(state.encounter?.lastRound?.hits).toEqual([
      { from: "kalian", to: "g1", amount: 4 },
      { from: "g2", to: "kalian", amount: 3 },
    ]);
    expect(state.health).toBe(17);
    expect(state.encounter?.phase).toBe("combat");
    state = killGuard(state, "g1", [1]);
    state = killGuard(state, "g2");
    state = killGuard(state, "g2");
    expect(state.encounter?.phase).toBe("victory");
    const revealed = reduce(state, { type: "encounterReveal" });
    expect(a1cAftermathParagraphs(revealed)).toEqual([...A1C_TEXT.raspBoth]);
    expect(firstAftermath(revealed)?.text).toBe(A1C_TEXT.raspBoth[0]);
  });
});

describe("A1c sword check", () => {
  it("kills Deren on a 1 and confirms it only after victory", () => {
    let state = reduce(enterA1c(), { type: "choose", choiceId: "a1c_sword" });
    expect(state.encounter?.combatStarted).toBe(false);
    expect(encounterFollowParagraphs(state)).toEqual([...A1C_TEXT.swordIntro]);
    state = reduce(state, { type: "encounterDeren", random: faces(1) });
    expect(state.encounter?.derenRoll).toBe(1);
    expect(state.encounter?.derenStatus).toBe("dead");
    expect(state.flags).toContain("deren_dead");
    expect(preCombatParagraphs(state.encounter!)).toEqual([...A1C_TEXT.swordRoll1]);
    expect(state.encounter?.guards.g1.active).toBe(true);
    expect(state.encounter?.guards.g2.active).toBe(true);
    const saved = readSave(JSON.stringify(serialize(state)))!;
    expect(saved.encounter?.derenRoll).toBe(1);
    const reroll = reduce(saved, { type: "encounterDeren", random: faces(6) });
    expect(reroll.encounter?.derenRoll).toBe(1);
    state = reduce(state, { type: "encounterBegin" });
    state = killGuard(state, "g1");
    state = killGuard(state, "g1", [1]);
    state = killGuard(state, "g2");
    state = killGuard(state, "g2");
    expect(state.encounter?.phase).toBe("victory");
    const revealed = reduce(state, { type: "encounterReveal" });
    expect(a1cAftermathParagraphs(revealed)).toEqual([...A1C_TEXT.swordDead]);
    expect(firstAftermath(revealed)?.text).toBe(A1C_TEXT.swordDead[0]);
    expect(a1cAftermathParagraphs(revealed).join(" ")).not.toContain(
      A1C_TEXT.swordLive[0],
    );
    const heal = reduce(revealed, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "kalian",
    });
    expect(heal.health).toBe(revealed.health);
  });

  it("keeps Deren’s original ankle injury on 2–6", () => {
    const state = takeSword(5);
    expect(state.encounter?.derenStatus).toBe("original");
    expect(state.flags).not.toContain("deren_dead");
    expect(preCombatParagraphs(state.encounter!)).toEqual([
      ...A1C_TEXT.swordRollLive,
    ]);
    let win = killGuard(state, "g1");
    win = killGuard(win, "g1", [1]);
    win = killGuard(win, "g2");
    win = killGuard(win, "g2");
    const revealed = reduce(win, { type: "encounterReveal" });
    expect(a1cAftermathParagraphs(revealed)).toEqual([...A1C_TEXT.swordLive]);
    expect(encounterMarkerLabel(revealed.encounter!)).toBe("Бой в избата · Победа");
    expect(encounterAftermathCursor(revealed)?.blockId).toBe("encounter");
  });
});

describe("A1c shared combat and defeat", () => {
  it("records two independent hits and a tie with no damage", () => {
    let state = takeSword(4);
    state = { ...state, health: 20 };
    state = reduce(state, { type: "encounterSelect", guardId: "g1" });
    const tied = reduce(state, { type: "encounterResolve", random: faces(1, 3, 3) });
    expect(tied.encounter?.lastRound?.hits).toEqual([]);
    expect(tied.health).toBe(20);
    const crushed = reduce(state, {
      type: "encounterResolve",
      random: faces(1, 6, 6),
    });
    expect(crushed.encounter?.lastRound?.hits).toEqual([
      { from: "g1", to: "kalian", amount: 3 },
      { from: "g2", to: "kalian", amount: 3 },
    ]);
    expect(crushed.health).toBe(14);
    const saved = readSave(JSON.stringify(serialize(crushed)))!;
    const twice = reduce(saved, { type: "encounterResolve", random: faces(6, 1, 1) });
    expect(twice.health).toBe(14);
    expect(twice.encounter?.rounds).toHaveLength(1);
  });

  it("shows only the A1c defeat marker and text", () => {
    for (const start of [takeRasp, () => takeSword(6)]) {
      let dead = start();
      dead = { ...dead, health: 3 };
      dead = reduce(dead, { type: "encounterSelect", guardId: "g1" });
      dead = reduce(dead, { type: "encounterResolve", random: faces(1, 6) });
      expect(dead.health).toBe(0);
      expect(dead.encounter?.phase).toBe("defeat");
      const revealed = reduce(dead, { type: "encounterReveal" });
      expect(a1cAftermathParagraphs(revealed)).toEqual([A1C_TEXT.defeat]);
      expect(a1cAftermathParagraphs(revealed)).not.toContain(A1A_TEXT.defeat);
      expect(encounterMarkerLabel(revealed.encounter!)).toBe(
        "Бой в избата · Поражение",
      );
      expect(a1cFollowParagraphs(revealed)).not.toContain(A1C_TEXT.raspEarly[0]);
      expect(a1cFollowParagraphs(revealed)).not.toContain(A1C_TEXT.swordLive[0]);
      const kinds = buildStream(revealed).map((block) => block.kind);
      expect(kinds).not.toContain("encounterHeal");
      expect(kinds).not.toContain("unwritten");
    }
  });

  it("keeps the check and combat marker after reload", () => {
    let state = reduce(enterA1c(), { type: "choose", choiceId: "a1c_sword" });
    state = reduce(state, { type: "encounterDeren", random: faces(4) });
    const mid = readSave(JSON.stringify(serialize(state)))!;
    expect(mid.encounter?.derenRoll).toBe(4);
    expect(mid.encounter?.combatStarted).toBe(false);
    expect(UI.parryPrompt).toContain("отбие удара");
    state = reduce(mid, { type: "encounterBegin" });
    state = killGuard(state, "g1");
    const hit = readSave(JSON.stringify(serialize(state)))!;
    expect(hit.encounter?.guards.g1.hp).toBe(4);
    const again = reduce(hit, { type: "encounterResolve", random: faces(6, 1) });
    expect(again.encounter?.guards.g1.hp).toBe(4);
    state = killGuard(hit, "g1", [1]);
    state = killGuard(state, "g2");
    state = killGuard(state, "g2");
    state = reduce(state, { type: "encounterReveal" });
    const done = readSave(JSON.stringify(serialize(state)))!;
    expect(firstAftermath(done)?.text).toBe(A1C_TEXT.swordLive[0]);
    expect(encounterAftermathCursor(done)?.blockId).toBe("encounter");
  });
});
