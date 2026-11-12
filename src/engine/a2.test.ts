import { describe, expect, it } from "vitest";
import { A2A_TEXT } from "@/content/a2a";
import { A2B_TEXT } from "@/content/a2b";
import {
  KILNS_SCENE_ID,
  KILNS_TEXT,
  kilnsParagraphs,
} from "@/content/kilns";
import { derenAccompanies } from "@/content/upper_road";
import { SCENE_BY_ID, SCENES } from "@/content/scenes";
import { CATALOG } from "@/content/items";
import { bookWaitHint, UI } from "@/content/ui";
import {
  cursorAfterPreCombatRoll,
  encounterAftermathCursor,
  livingActive,
} from "./encounter";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import {
  buildStream,
  canUnlockForward,
  revealLinearContinuations,
} from "./reading";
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

function playToA2() {
  let state = revealLinearContinuations(createInitialState());
  state = reduce(state, { type: "choose", choiceId: "choose_a" });
  state = packItems(
    state,
    CATALOG.slice(0, 6).map((item) => item.id),
  );
  return reduce(state, { type: "choose", choiceId: "a2" });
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
  return reduce(next, {
    type: "encounterResolve",
    random: faces(6, 1, ...extraDice),
  });
}

function enterRescue(die: number) {
  let state = reduce(playToA2(), { type: "choose", choiceId: "a2a" });
  state = reduce(state, { type: "choose", choiceId: "a2a_rescue" });
  state = reduce(state, { type: "encounterDeren", random: faces(die) });
  return reduce(state, { type: "encounterBegin" });
}

function enterA2b(die: number) {
  let state = reduce(playToA2(), { type: "choose", choiceId: "a2b" });
  state = reduce(state, { type: "encounterDeren", random: faces(die) });
  return reduce(state, { type: "encounterBegin" });
}

function winBow(state: ReturnType<typeof createInitialState>) {
  let next = state;
  next = killGuard(next, "g1");
  next = killGuard(next, "g1");
  return next;
}

function winA2b(state: ReturnType<typeof createInitialState>) {
  let next = state;
  if (next.encounter?.branch === "note_alert") {
    next = killGuard(next, "g1");
    next = killGuard(next, "g1");
    next = killGuard(next, "g2");
    next = killGuard(next, "g2");
    return next;
  }
  next = killGuard(next, "g1");
  next = killGuard(next, "g1");
  next = killGuard(next, "g2");
  next = killGuard(next, "g2");
  return next;
}

describe("A2 routes and kiln arrival", () => {
  it("replaces the shared A2 intro once and publishes the three documented labels", () => {
    const a2 = playToA2();
    const text = paragraphsOf(a2, "a2").join("\n");
    expect(text).toContain("Ще го вземат, щом пристигне каруцата.");
    expect(text).not.toContain("Утре ще го вземат");
    expect(text).not.toContain("Другият повдига фенера.");
    expect(allParagraphs(a2).filter((line) => line === "Идват двама.")).toHaveLength(
      1,
    );
    expect(SCENE_BY_ID.a2?.choices?.map((choice) => choice.label)).toEqual([
      "Ще се покажеш на арбалетчика и ще използваш пълномощното си от Варден, за да поискаш разговор с пленника.",
      "Ще се промъкнеш в хижата след другия пазач, за да вземеш запечатания лист.",
      "Ще останеш скрит, докато качат пленника, и ще проследиш каруцата, за да видиш къде го отвеждат.",
    ]);
    expect(SCENES.some((scene) => scene.id === "a2a")).toBe(true);
    expect(SCENE_BY_ID.a2?.kicker).toBe("Завръщащите се");
    expect(SCENE_BY_ID.a2a?.kicker).toBe("Арбалетчикът");
    expect(SCENE_BY_ID.a2b?.kicker).toBe("Запечатаният лист");
    expect(SCENE_BY_ID.a2c?.kicker).toBe("Проследяването");
    for (const id of ["a2", "a2a", "a2b", "a2c"] as const) {
      expect(SCENE_BY_ID[id]?.kicker, id).not.toMatch(/А2/i);
    }
  });

  it("uses the Varden credential for a supervised interview, then merges withdrawal into tracking", () => {
    const interview = reduce(playToA2(), { type: "choose", choiceId: "a2a" });
    expect(interview.flags).toContain("brenor_climbed_alone");
    expect(interview.encounter).toBeNull();
    const withdrawn = reduce(interview, {
      type: "choose",
      choiceId: "a2a_withdraw",
    });
    expect(withdrawn.encounter).toBeNull();
    expect(withdrawn.visited).toEqual(
      expect.arrayContaining(["a2_withdraw", "a2_track", KILNS_SCENE_ID]),
    );
    expect(withdrawn.visited).not.toContain("upper_road");
    expect(paragraphsOf(withdrawn, "a2_withdraw")[0]).toContain(
      "Разбрах каквото ми трябваше",
    );
    expect(paragraphsOf(withdrawn, "a2_track")).toEqual(
      SCENE_BY_ID.a2_track?.paragraphs,
    );
    expect(paragraphsOf(withdrawn, KILNS_SCENE_ID)).toEqual(
      kilnsParagraphs(withdrawn),
    );
    expect(paragraphsOf(withdrawn, KILNS_SCENE_ID)).toEqual(
      expect.arrayContaining([
        ...KILNS_TEXT.a2Track,
        KILNS_TEXT.appearDeren,
        ...KILNS_TEXT.courtyard,
      ]),
    );
    expect(paragraphsOf(withdrawn, KILNS_SCENE_ID)).not.toContain(
      KILNS_TEXT.appearFirst,
    );
    expect(derenAccompanies(withdrawn)).toBe(false);
    expect(paragraphsOf(withdrawn, KILNS_SCENE_ID)).not.toContain(
      KILNS_TEXT.derenCourtyard[0],
    );
    expect(
      buildStream(withdrawn).some(
        (block) => block.kind === "choices" && block.sceneId === KILNS_SCENE_ID,
      ),
    ).toBe(true);
    expect(canUnlockForward(withdrawn)).toBe(false);
  });

  it("gives direct A2v its own observation before the same tracking copy", () => {
    const direct = reduce(playToA2(), { type: "choose", choiceId: "a2c" });
    expect(direct.encounter).toBeNull();
    expect(direct.flags).not.toContain("brenor_climbed_alone");
    expect(direct.flags).toContain("deren_prisoner");
    expect(paragraphsOf(direct, "a2c")[0]).toContain("отзад е празна");
    expect(paragraphsOf(direct, "a2_track")).toEqual(
      SCENE_BY_ID.a2_track?.paragraphs,
    );
    expect(direct.visited).not.toContain("a2_withdraw");
    expect(paragraphsOf(direct, KILNS_SCENE_ID)).toEqual(kilnsParagraphs(direct));
    expect(paragraphsOf(direct, KILNS_SCENE_ID)).toEqual(
      expect.arrayContaining([
        ...KILNS_TEXT.a2Track,
        KILNS_TEXT.appearFirst,
        ...KILNS_TEXT.courtyard,
      ]),
    );
    expect(paragraphsOf(direct, KILNS_SCENE_ID)).not.toContain(
      KILNS_TEXT.appearDeren,
    );
    expect(derenAccompanies(direct)).toBe(false);
    const merged = reduce(
      reduce(playToA2(), { type: "choose", choiceId: "a2a" }),
      { type: "choose", choiceId: "a2a_withdraw" },
    );
    expect(paragraphsOf(direct, "a2_track")).toEqual(
      paragraphsOf(merged, "a2_track"),
    );
    expect(allParagraphs(direct).filter((line) => line.includes("Изчакваш каруцата да потегли"))).toHaveLength(
      1,
    );
  });

  it("rescues on 4–6 against the crossbowman only, then parks the cart", () => {
    let state = enterRescue(5);
    expect(state.encounter?.branch).toBe("bow");
    expect(livingActive(state.encounter!)).toEqual(["g1"]);
    expect(state.encounter?.selectedTarget).toBe("g1");
    state = winBow(state);
    expect(state.encounter?.phase).toBe("victory");
    const revealed = reduce(state, { type: "encounterReveal" });
    const a2a = paragraphsOf(revealed, "a2a");
    expect(a2a).toEqual(
      expect.arrayContaining([
        ...A2A_TEXT.rescueIntro,
        ...A2A_TEXT.rollHigh,
        A2A_TEXT.cartHigh,
        A2A_TEXT.cartRoad,
        ...A2A_TEXT.park,
      ]),
    );
    expect(a2a.indexOf(A2A_TEXT.cartRoad)).toBeLessThan(a2a.indexOf(A2A_TEXT.park[0]));
    expect(a2a.indexOf(A2A_TEXT.cartHigh)).toBeLessThan(a2a.indexOf(A2A_TEXT.cartRoad));
    expect(revealed.visited).toContain(KILNS_SCENE_ID);
    expect(revealed.visited).not.toContain("a2_track");
    expect(paragraphsOf(revealed, KILNS_SCENE_ID)).toEqual(
      kilnsParagraphs(revealed),
    );
    expect(paragraphsOf(revealed, KILNS_SCENE_ID)).toEqual(
      expect.arrayContaining([
        ...KILNS_TEXT.a2aRescue,
        KILNS_TEXT.appearDeren,
        ...KILNS_TEXT.courtyard,
        ...KILNS_TEXT.derenCourtyard,
      ]),
    );
    expect(paragraphsOf(revealed, KILNS_SCENE_ID)).not.toContain(
      KILNS_TEXT.a2Track[0],
    );
    expect(revealed.flags).toContain("deren_rescued");
    expect(revealed.flags).not.toContain("deren_departed");
    expect(derenAccompanies(revealed)).toBe(true);
    expect(
      buildStream(revealed).some(
        (block) => block.kind === "choices" && block.sceneId === KILNS_SCENE_ID,
      ),
    ).toBe(true);
  });

  it("rescues on 1–3 through escort then crossbowman and carries HP", () => {
    let state = enterRescue(2);
    expect(state.encounter?.branch).toBe("escort");
    expect(livingActive(state.encounter!)).toEqual(["g1"]);
    expect(state.encounter?.selectedTarget).toBe("g1");
    state = { ...state, health: 18 };
    const before = state.health;
    state = killGuard(state, "g1");
    expect(state.health).toBe(before);
    state = killGuard(state, "g1");
    expect(state.encounter?.guards.g2.active).toBe(true);
    state = killGuard(state, "g2");
    state = killGuard(state, "g2");
    expect(state.encounter?.branch).toBe("bow");
    expect(state.encounter?.phase).toBe("combat");
    const afterEscort = state.health;
    expect(livingActive(state.encounter!)).toEqual(["g1"]);
    expect(state.encounter?.selectedTarget).toBe("g1");
    state = winBow(state);
    expect(state.health).toBe(afterEscort);
    const revealed = reduce(state, { type: "encounterReveal" });
    expect(revealed.encounter?.phase).toBe("victory");
    const a2a = paragraphsOf(revealed, "a2a");
    expect(a2a).toContain(A2A_TEXT.park[0]);
    expect(a2a).toContain(A2A_TEXT.cartRoad);
    expect(a2a).toContain(A2A_TEXT.rollLow[0]);
    expect(a2a).not.toContain(A2A_TEXT.rollHigh[0]);
    expect(a2a).not.toContain(A2A_TEXT.cartHigh);
    expect(a2a.indexOf(A2A_TEXT.cartRoad)).toBeLessThan(a2a.indexOf(A2A_TEXT.park[0]));
    expect(paragraphsOf(revealed, KILNS_SCENE_ID)).toEqual(
      kilnsParagraphs(revealed),
    );
    const saved = parseSave(JSON.stringify(serialize(revealed)))!;
    expect(paragraphsOf(saved.state, "a2a")).toEqual(a2a);
  });

  it("ends A2a on defeat without kilns or a second fight", () => {
    let state = enterRescue(5);
    state = { ...state, health: 3 };
    state = reduce(state, { type: "encounterSelect", guardId: "g1" });
    state = reduce(state, { type: "encounterResolve", random: faces(1, 6) });
    expect(state.encounter?.phase).toBe("defeat");
    const revealed = reduce(state, { type: "encounterReveal" });
    expect(revealed.visited).not.toContain(KILNS_SCENE_ID);
    expect(paragraphsOf(revealed, "a2a")).toContain(A2A_TEXT.defeat);
  });

  it("fights A2b 4–6 with a late crossbowman and grants the note once", () => {
    let state = enterA2b(6);
    expect(state.visited).not.toContain(KILNS_SCENE_ID);
    expect(state.encounter?.branch).toBe("note");
    expect(livingActive(state.encounter!)).toEqual(["g1"]);
    expect(state.questItems).toContain("sealed_note");
    state = killGuard(state, "g1");
    state = killGuard(state, "g1");
    expect(state.encounter?.phase).toBe("combat");
    expect(state.encounter?.guards.g2.active).toBe(true);
    state = killGuard(state, "g2");
    state = killGuard(state, "g2");
    expect(state.encounter?.phase).toBe("victory");
    const revealed = reduce(state, { type: "encounterReveal" });
    expect(revealed.questItems.filter((id) => id === "sealed_note")).toHaveLength(
      1,
    );
    expect(revealed.flags).toEqual(
      expect.arrayContaining([
        "rear_door_hint",
        "deren_departed",
        "brenor_climbed_alone",
      ]),
    );
    const a2b = paragraphsOf(revealed, "a2b");
    expect(a2b).toEqual(
      expect.arrayContaining([
        ...A2B_TEXT.rollHigh,
        A2B_TEXT.afterVictoryLead,
        A2B_TEXT.keyOnly,
        A2B_TEXT.afterVictoryLantern,
        ...A2B_TEXT.afterVictory,
        ...A2B_TEXT.afterEscape,
      ]),
    );
    expect(a2b).not.toContain(A2B_TEXT.pickupAndKey);
    expect(a2b).not.toContain(A2B_TEXT.throwInstruction);
    expect(a2b).not.toContain("Прибираш листа, ако още е на масата");
    expect(a2b.join("\n")).toContain("Никой не поглежда към склона");
    expect(a2b.join("\n")).not.toContain("ще те чакам");
    expect(a2b.join("\n")).not.toContain("Орден");
    expect(encounterAftermathCursor(revealed)?.blockId).toBe(
      `p:${SCENE_BY_ID.a2b!.paragraphs.length + A2B_TEXT.rollHigh.length}`,
    );
    expect(a2b.filter((line) => line.includes("запечатания лист"))).toHaveLength(1);
    expect(paragraphsOf(revealed, KILNS_SCENE_ID)).toEqual(
      kilnsParagraphs(revealed),
    );
    expect(paragraphsOf(revealed, KILNS_SCENE_ID)).toEqual(
      expect.arrayContaining([
        ...KILNS_TEXT.a2b,
        KILNS_TEXT.appearDeren,
        ...KILNS_TEXT.courtyard,
        ...KILNS_TEXT.letter,
      ]),
    );
    expect(derenAccompanies(revealed)).toBe(false);
    expect(paragraphsOf(revealed, KILNS_SCENE_ID)).not.toContain(
      KILNS_TEXT.derenCourtyard[0],
    );
    expect(paragraphsOf(revealed, KILNS_SCENE_ID).join("\n")).toContain(
      "През пролуката между навеса",
    );
    expect(revealed.flags).not.toContain("deren_rescued");
    expect(revealed.flags.filter((flag) => flag === "deren_departed")).toHaveLength(
      1,
    );
    const saved = parseSave(JSON.stringify(serialize(revealed)))!;
    expect(saved.state.questItems.filter((id) => id === "sealed_note")).toHaveLength(
      1,
    );
    expect(paragraphsOf(saved.state, "a2b")).toEqual(paragraphsOf(revealed, "a2b"));
    expect(saved.state.flags).toContain("deren_departed");
    expect(allParagraphs(saved.state).filter((line) => line === "Идват двама.")).toHaveLength(
      1,
    );
  });

  it("fights A2b 1–3 with both guards from round 1 before the interview", () => {
    let state = enterA2b(1);
    expect(state.encounter?.branch).toBe("note_alert");
    expect(livingActive(state.encounter!).sort()).toEqual(["g1", "g2"]);
    expect(state.encounter?.selectedTarget).toBeNull();
    expect(state.questItems).not.toContain("sealed_note");
    state = winA2b(state);
    const revealed = reduce(state, { type: "encounterReveal" });
    expect(revealed.questItems).toContain("sealed_note");
    const a2b = paragraphsOf(revealed, "a2b");
    expect(a2b).toContain(A2B_TEXT.pickupAndKey);
    expect(a2b).toContain(A2B_TEXT.afterVictoryLead);
    expect(a2b).toContain(A2B_TEXT.afterVictoryLantern);
    expect(a2b).not.toContain(A2B_TEXT.keyOnly);
    expect(a2b).toEqual(
      expect.arrayContaining([...A2B_TEXT.afterVictory, ...A2B_TEXT.afterEscape]),
    );
    expect(a2b.filter((line) => line === A2B_TEXT.pickupAndKey)).toHaveLength(1);
    expect(a2b).not.toContain(A2B_TEXT.throwInstruction);
    expect(a2b).not.toContain("Прибираш листа, ако още е на масата");
    expect(encounterAftermathCursor(revealed)?.blockId).toBe(
      `p:${SCENE_BY_ID.a2b!.paragraphs.length + A2B_TEXT.rollLow.length}`,
    );
    expect(revealed.sceneId).toBe(KILNS_SCENE_ID);
    expect(revealed.flags).toContain("deren_departed");
    expect(paragraphsOf(revealed, KILNS_SCENE_ID)).toEqual(
      kilnsParagraphs(revealed),
    );
    const saved = parseSave(JSON.stringify(serialize(revealed)))!;
    expect(saved.state.questItems.filter((id) => id === "sealed_note")).toHaveLength(
      1,
    );
    expect(saved.state.flags).toContain("deren_departed");
    expect(paragraphsOf(saved.state, "a2b")).toEqual(a2b);
    expect(paragraphsOf(saved.state, KILNS_SCENE_ID)).toEqual(
      paragraphsOf(revealed, KILNS_SCENE_ID),
    );
    expect(
      buildStream(revealed).filter(
        (block) => block.kind === "choices" && block.sceneId === KILNS_SCENE_ID,
      ),
    ).toHaveLength(1);
  });

  it("shows one book wait hint and drops the throw line after the A2b roll", () => {
    expect(
      bookWaitHint({
        nextDisabled: true,
        combatPending: true,
        hasChoices: true,
        hasEquipment: false,
      }),
    ).toBe(UI.waitToOpenCombat);
    expect(
      bookWaitHint({
        nextDisabled: true,
        combatPending: false,
        hasChoices: true,
        hasEquipment: false,
      }),
    ).toBe(UI.waitForChoice);
    const open = reduce(playToA2(), { type: "choose", choiceId: "a2b" });
    expect(SCENE_BY_ID.a2b?.paragraphs).not.toContain(A2B_TEXT.throwInstruction);
    expect(paragraphsOf(open, "a2b")).toContain(A2B_TEXT.throwInstruction);
    const high = reduce(open, { type: "encounterDeren", random: faces(6) });
    expect(paragraphsOf(high, "a2b")).toEqual(
      expect.arrayContaining([...A2B_TEXT.rollHigh]),
    );
    expect(paragraphsOf(high, "a2b")).not.toContain(A2B_TEXT.throwInstruction);
    expect(cursorAfterPreCombatRoll(high)?.blockId).toBe(
      `p:${SCENE_BY_ID.a2b!.paragraphs.length}`,
    );
    const low = reduce(open, { type: "encounterDeren", random: faces(1) });
    expect(paragraphsOf(low, "a2b")).toEqual(
      expect.arrayContaining([...A2B_TEXT.rollLow]),
    );
    expect(paragraphsOf(low, "a2b")).not.toContain(A2B_TEXT.throwInstruction);
  });

  it("does not reopen A2 combat or duplicate tracking after reload", () => {
    const withdrawn = reduce(
      reduce(playToA2(), { type: "choose", choiceId: "a2a" }),
      { type: "choose", choiceId: "a2a_withdraw" },
    );
    const saved = parseSave(JSON.stringify(serialize(withdrawn)))!;
    expect(saved.state.encounter).toBeNull();
    expect(paragraphsOf(saved.state, "a2_track")).toHaveLength(3);
    expect(saved.state.flags.filter((flag) => flag === "deren_prisoner")).toHaveLength(
      1,
    );
  });
});
