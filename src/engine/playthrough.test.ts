import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import { applyCast } from "@/content/cast";
import { A1A, A1A_TEXT } from "@/content/a1a";
import { A1B_TEXT } from "@/content/a1b";
import { B1B_IDS } from "@/content/b1b";
import { encounterMarkerLabel } from "@/content/combat";
import { UI } from "@/content/ui";
import { SCENE_BY_ID } from "@/content/scenes";
import { reduce } from "./game";
import {
  a1aDerenConsequence,
  startA1aEncounter,
  startA1cEncounter,
  startB1aEncounter,
  startB1bEncounter,
  startB2bEncounter,
} from "./encounter";
import { buildStream, type StreamBlock } from "./reading";
import { createInitialState } from "./state";
import type { A1aGuardId, GameState } from "./types";

function faces(...dice: number[]) {
  let index = 0;
  return () => ((dice[index++] ?? 1) - 0.5) / 6;
}

const singleRollEncounters: Record<string, (state: GameState) => GameState> = {
  a1a: (state) => startA1aEncounter(state, "ditch"),
  a1c: (state) => startA1cEncounter(state, "sword"),
  b1a: startB1aEncounter,
  [B1B_IDS.strike]: (state) => startB1bEncounter(state, B1B_IDS.strike),
  [B1B_IDS.wait]: (state) => startB1bEncounter(state, B1B_IDS.wait),
  b2b: startB2bEncounter,
};

it.each(Object.entries(singleRollEncounters))("keeps the %s die result in encounter state and off the page", (sceneId, start) => {
  const pending = start({ ...createInitialState(), sceneId, visited: [sceneId] });
  
  for (const face of [2, 6]) {
    const rolled = reduce(pending, { type: "encounterDeren", random: faces(face) });
    const encounter = rolled.encounter;
    expect(encounter?.derenRoll).toBe(face);
    if (!encounter) throw new Error(`Missing encounter for ${sceneId}`);
    const history = { ...rolled, encounter: null, pastEncounters: [encounter], sceneId: "kilns" };
    for (const state of [rolled, history]) {
      expect(buildStream(state).map((block) => block.id)).not.toContain(`${sceneId}:rollResult`);
    }
  }
});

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

function enterHut(items: string[]) {
  const arrival = toArrival("choose_a", items);
  return reduce(arrival, { type: "choose", choiceId: "a1" });
}

function enterA1a(items = smokePack) {
  return reduce(enterHut(items), { type: "choose", choiceId: "a1a" });
}

function enterA1b(items: string[]) {
  return reduce(enterHut(items), { type: "choose", choiceId: "a1b" });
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
const millPack = [
  "herbal_kit",
  "antidote",
  "smoke_vial",
  "fire_mix",
  "rope_hook",
  "lockpicks",
];

function paragraphsOf(state: GameState, sceneId: string): string[] {
  return buildStream(state)
    .filter(
      (block): block is StreamBlock & { kind: "paragraph"; text: string } =>
        block.kind === "paragraph" && block.sceneId === sceneId,
    )
    .map((block) => block.text);
}

function kindsAroundMarker(state: GameState) {
  const stream = buildStream(state);
  const marker = stream.findIndex((block) => block.kind === "encounter");
  return {
    marker,
    before: stream[marker - 1],
    after: stream[marker + 1],
    kinds: stream.map((block) => block.kind),
  };
}

function expectedRound(
  kalianDie: number,
  target: A1aGuardId,
  enemyDice: { id: A1aGuardId; die: number }[],
) {
  const kalianTotal = kalianDie + 6;
  const hits: { from: string; to: string; amount: number }[] = [];
  let taken = 0;
  const dealt: Partial<Record<A1aGuardId, number>> = {};
  for (const enemy of enemyDice) {
    const total = enemy.die + A1A.guardSkill;
    if (enemy.id === target && kalianTotal > total) {
      hits.push({ from: "kalian", to: enemy.id, amount: A1A.kalianDamage });
      dealt[enemy.id] = A1A.kalianDamage;
    }
    if (total > kalianTotal) {
      hits.push({ from: enemy.id, to: "kalian", amount: A1A.guardDamage });
      taken += A1A.guardDamage;
    }
  }
  return { hits, taken, dealt };
}

function fightUntil(
  state: GameState,
  script: { target: A1aGuardId; dice: number[] }[],
) {
  let next = state;
  const log: ReturnType<typeof expectedRound>[] = [];
  for (const step of script) {
    if (
      next.encounter &&
      next.encounter.lastResolvedRound === next.encounter.round &&
      next.encounter.phase === "combat"
    ) {
      next = reduce(next, { type: "encounterAdvance" });
    }
    const acting = (["g1", "g2"] as const).filter((id) => {
      const guard = next.encounter?.guards[id];
      return Boolean(guard?.active && guard.hp > 0 && !guard.held && !guard.trapped);
    });
    const enemyDice = acting.map((id, index) => ({
      id,
      die: step.dice[index + 1] ?? 1,
    }));
    const forecast = expectedRound(step.dice[0] ?? 1, step.target, enemyDice);
    log.push(forecast);
    const beforeHp = next.health;
    const beforeGuards = {
      g1: next.encounter!.guards.g1.hp,
      g2: next.encounter!.guards.g2.hp,
    };
    next = reduce(next, { type: "encounterSelect", guardId: step.target });
    next = reduce(next, {
      type: "encounterResolve",
      random: faces(...step.dice),
    });
    expect(next.encounter?.lastRound?.hits).toEqual(forecast.hits);
    expect(next.health).toBe(Math.max(0, beforeHp - forecast.taken));
    expect(next.encounter?.guards.g1.hp).toBe(
      Math.max(0, beforeGuards.g1 - (forecast.dealt.g1 ?? 0)),
    );
    expect(next.encounter?.guards.g2.hp).toBe(
      Math.max(0, beforeGuards.g2 - (forecast.dealt.g2 ?? 0)),
    );
    if (next.encounter?.phase !== "combat") break;
  }
  return { state: next, log };
}

function winVsOne(target: A1aGuardId) {
  return [
    { target, dice: [6, 1] },
    { target, dice: [6, 1] },
  ];
}

function winVsTwo() {
  return [
    { target: "g1" as const, dice: [6, 1] },
    { target: "g1" as const, dice: [6, 1, 1] },
    { target: "g2" as const, dice: [6, 1] },
    { target: "g2" as const, dice: [6, 1] },
  ];
}

describe("full playthrough of written content", () => {
  it("plays routes B and C to their written ends and leaves pending choices unwritten", () => {
    for (const [route, arrival, first] of [
      ["choose_b", "b_arrival", "b1"],
      ["choose_c", "c_arrival", "c1"],
    ] as const) {
      let state = toArrival(route, millPack);
      expect(state.sceneId).toBe(arrival);
      expect(paragraphsOf(state, arrival).length).toBeGreaterThan(0);
      state = reduce(state, { type: "choose", choiceId: first });
      expect(SCENE_BY_ID[state.sceneId]?.kind).not.toBe("unwritten");
      expect(paragraphsOf(state, state.sceneId).length).toBeGreaterThan(0);
      const pending = SCENE_BY_ID[state.sceneId]?.choices?.find(
        (choice) => choice.unwritten,
      );
      if (pending) {
        const blocked = reduce(state, { type: "choose", choiceId: pending.id });
        expect(blocked.sceneId).toBe(state.sceneId);
        expect(blocked.unwrittenChoice).toBeNull();
      }
    }
  });

  it("plays A2 as published and A3 fork choices, and requires smoke for A1a", () => {
    const arrival = toArrival("choose_a", millPack);
    const a2 = reduce(arrival, { type: "choose", choiceId: "a2" });
    expect(a2.sceneId).toBe("a2");
    expect(paragraphsOf(a2, "a2")).toEqual(SCENE_BY_ID.a2?.paragraphs?.map(applyCast));
    expect(SCENE_BY_ID.a2?.choices?.every((choice) => !choice.unwritten)).toBe(
      true,
    );
    const a3 = reduce(arrival, { type: "choose", choiceId: "a3" });
    expect(a3.sceneId).toBe("a3");
    expect(paragraphsOf(a3, "a3")).toEqual(SCENE_BY_ID.a3?.paragraphs?.map(applyCast));
    expect(SCENE_BY_ID.a3?.choices?.map((choice) => choice.id)).toEqual([
      "a3a",
      "a3b",
    ]);
    expect(SCENE_BY_ID.a3?.choices?.every((choice) => !choice.unwritten)).toBe(
      true,
    );
    const hut = reduce(arrival, { type: "choose", choiceId: "a1" });
    const sneak = reduce(hut, { type: "choose", choiceId: "a1c" });
    expect(sneak.sceneId).toBe("a1c");
    expect(sneak.inventory.smoke_vial ?? 0).toBe(hut.inventory.smoke_vial ?? 0);
    const noSmoke = reduce(toArrival("choose_a", trapPack), {
      type: "choose",
      choiceId: "a1",
    });
    const denied = reduce(noSmoke, { type: "choose", choiceId: "a1a" });
    expect(denied.sceneId).toBe("a1");
    const opened = reduce(hut, { type: "choose", choiceId: "a1a" });
    expect(opened.sceneId).toBe("a1a");
    expect(opened.inventory.smoke_vial ?? 0).toBe(0);
  });

  it("plays A1a ditch 4–6: one guard, Deren’s kill in the book after the fight", () => {
    let state = reduce(enterA1a(), { type: "choose", choiceId: "a1a_ditch" });
    expect(paragraphsOf(state, "a1a").at(-1)).toBe(A1A_TEXT.ditchIntro);
    state = reduce(state, { type: "encounterDeren", random: faces(5) });
    expect(a1aDerenConsequence(state.encounter!)).toBe(A1A_TEXT.ditchHold);
    expect(state.encounter?.guards.g2.held).toBe(true);
    state = reduce(state, { type: "encounterBegin" });
    const fought = fightUntil(state, winVsOne("g1"));
    expect(fought.state.encounter?.phase).toBe("victory");
    expect(fought.state.encounter?.guards.g2.hp).toBe(0);
    expect(
      fought.state.encounter?.rounds.some((round) =>
        round.participants.some((entry) => entry.id === "g2"),
      ),
    ).toBe(false);
    const revealed = reduce(fought.state, { type: "encounterReveal" });
    const texts = paragraphsOf(revealed, "a1a");
    expect(texts).toEqual([
      ...(SCENE_BY_ID.a1a?.paragraphs ?? []).map(applyCast),
      A1A_TEXT.ditchIntro,
      ...A1A_TEXT.ditchHoldAfter,
      A1A_TEXT.shelterLive,
      A1B_TEXT.afterHorse,
      A1B_TEXT.afterGuide,
      A1B_TEXT.afterParting,
    ]);
    expect(texts).not.toContain(A1A_TEXT.ditchHold);
    expect(encounterMarkerLabel(revealed.encounter!)).toBe(
      "Бой край хижата · Победа",
    );
    const around = kindsAroundMarker(revealed);
    expect(around.before).toMatchObject({ kind: "paragraph", sceneId: "a1a", text: A1A_TEXT.ditchIntro });
    expect(around.after && "text" in around.after && around.after.text).toBe(
      A1A_TEXT.ditchHoldAfter[0],
    );
  });

  it("plays A1a ditch 2–3 and 1 with matching shelter text", () => {
    const woundStart = () => {
      let state = reduce(enterA1a(), { type: "choose", choiceId: "a1a_ditch" });
      state = reduce(state, { type: "encounterDeren", random: faces(2) });
      return reduce(state, { type: "encounterBegin" });
    };
    const wound = fightUntil(woundStart(), winVsTwo());
    const woundRevealed = reduce(wound.state, { type: "encounterReveal" });
    expect(paragraphsOf(woundRevealed, "a1a")).toEqual([
      ...(SCENE_BY_ID.a1a?.paragraphs ?? []).map(applyCast),
      A1A_TEXT.ditchIntro,
      A1A_TEXT.ditchWoundAfter,
      A1A_TEXT.shelterLive,
    ]);
    const treated = reduce(woundRevealed, {
      type: "encounterHeal",
      itemId: "herbal_kit",
      target: "deren",
    });
    const treatedStream = buildStream(treated);
    const choicesAt = treatedStream.findIndex((block) => block.kind === "encounterHeal");
    const resultAt = treatedStream.findIndex((block) =>
      block.kind === "paragraph" && block.text === A1A_TEXT.shelterTreated
    );
    expect(choicesAt).toBeGreaterThanOrEqual(0);
    expect(resultAt).toBeGreaterThan(choicesAt);
    expect(treated.health).toBe(woundRevealed.health);
    expect(a1aDerenConsequence(wound.state.encounter!)).toBe(A1A_TEXT.ditchWound);
    expect(UI.clothDeren).toBe(
      "Откъсваш ивица от разсечения ръкав на Дерен и му помагаш да притисне раната.",
    );
    const cloth = reduce(woundRevealed, { type: "encounterCloth" });
    expect(cloth.inventory).toEqual(woundRevealed.inventory);
    expect(paragraphsOf(cloth, "a1a")).toEqual([
      ...(SCENE_BY_ID.a1a?.paragraphs ?? []).map(applyCast),
      A1A_TEXT.ditchIntro,
      A1A_TEXT.ditchWoundAfter,
      A1A_TEXT.shelterLive,
      A1A_TEXT.shelterCloth,
    ]);

    let dead = reduce(enterA1a(), { type: "choose", choiceId: "a1a_ditch" });
    dead = reduce(dead, { type: "encounterDeren", random: faces(1) });
    expect(a1aDerenConsequence(dead.encounter!)).toBe(A1A_TEXT.ditchDeath);
    dead = reduce(dead, { type: "encounterBegin" });
    const deadWin = fightUntil(dead, winVsTwo());
    const deadRevealed = reduce(deadWin.state, { type: "encounterReveal" });
    expect(paragraphsOf(deadRevealed, "a1a")).toEqual([
      ...(SCENE_BY_ID.a1a?.paragraphs ?? []).map(applyCast),
      A1A_TEXT.ditchIntro,
      A1A_TEXT.ditchDeathAfter,
      A1A_TEXT.shelterDead,
    ]);
    expect(paragraphsOf(deadRevealed, "a1a")).not.toContain(A1A_TEXT.shelterLive);
  });

  it("plays A1a woodpile with both guards and the return-to-ditch text", () => {
    let state = reduce(enterA1a(), { type: "choose", choiceId: "a1a_woodpile" });
    expect(paragraphsOf(state, "a1a").slice(-2)).toEqual([
      A1A_TEXT.woodpileIntro,
      A1A_TEXT.woodpileFight,
    ]);
    const fought = fightUntil(state, winVsTwo());
    expect(fought.state.encounter?.phase).toBe("victory");
    const revealed = reduce(fought.state, { type: "encounterReveal" });
    expect(paragraphsOf(revealed, "a1a")).toEqual([
      ...(SCENE_BY_ID.a1a?.paragraphs ?? []).map(applyCast),
      A1A_TEXT.woodpileIntro,
      A1A_TEXT.woodpileFight,
      A1A_TEXT.woodpileAfter,
      A1A_TEXT.shelterLive,
      A1B_TEXT.afterHorse,
      A1B_TEXT.afterGuide,
      A1B_TEXT.afterParting,
    ]);
    const around = kindsAroundMarker(revealed);
    expect(around.before && "text" in around.before && around.before.text).toBe(
      A1A_TEXT.woodpileFight,
    );
    expect(around.after && "text" in around.after && around.after.text).toBe(
      A1A_TEXT.woodpileAfter,
    );
  });

  it("plays A1b trap and sword with the matching climb-out texts", () => {
    let trap = reduce(enterA1b(trapPack), { type: "choose", choiceId: "a1b_trap" });
    expect(trap.encounter?.guards.g1.trapped).toBe(true);
    const trapWin = fightUntil(trap, winVsOne("g2"));
    expect(
      trapWin.state.encounter?.rounds.some((round) =>
        round.participants.some((entry) => entry.id === "g1"),
      ),
    ).toBe(false);
    expect(trapWin.state.encounter?.guards.g1.hp).toBe(8);
    const trapRevealed = reduce(trapWin.state, { type: "encounterReveal" });
    expect(paragraphsOf(trapRevealed, "a1b")).toEqual([
      ...(SCENE_BY_ID.a1b?.paragraphs ?? []).map(applyCast),
      A1B_TEXT.trap1,
      A1B_TEXT.trap2,
      A1B_TEXT.trap3,
      A1B_TEXT.trap4,
      A1B_TEXT.trapReturn,
      A1B_TEXT.afterCall,
      A1B_TEXT.afterClimb,
      A1B_TEXT.trapWitness,
      A1B_TEXT.afterShelter,
      A1B_TEXT.afterGuide,
      A1B_TEXT.afterParting,
    ]);
    expect(encounterMarkerLabel(trapRevealed.encounter!)).toBe(
      "Бой в избата · Победа",
    );

    let sword = reduce(enterA1b(millPack), {
      type: "choose",
      choiceId: "a1b_sword",
    });
    const swordWin = fightUntil(sword, winVsTwo());
    const swordRevealed = reduce(swordWin.state, { type: "encounterReveal" });
    expect(paragraphsOf(swordRevealed, "a1b")).toEqual([
      ...(SCENE_BY_ID.a1b?.paragraphs ?? []).map(applyCast),
      A1B_TEXT.sword1,
      A1B_TEXT.sword2,
      A1B_TEXT.sword3,
      A1B_TEXT.swordReturn,
      A1B_TEXT.afterCall,
      A1B_TEXT.afterClimb,
      A1B_TEXT.afterShelter,
      A1B_TEXT.afterGuide,
      A1B_TEXT.afterParting,
    ]);
    expect(paragraphsOf(swordRevealed, "a1b")).not.toContain(A1B_TEXT.trapWitness);
  });

  it("ends with the defeat line and a read-only loss marker if Kalian falls", () => {
    const deaths: { label: string; setup: () => GameState }[] = [
      {
        label: "A1a ditch",
        setup: () => {
          let state = reduce(enterA1a(), { type: "choose", choiceId: "a1a_ditch" });
          state = reduce(state, { type: "encounterDeren", random: faces(5) });
          state = reduce(state, { type: "encounterBegin" });
          return { ...state, health: 3 };
        },
      },
      {
        label: "A1a woodpile",
        setup: () => {
          const state = reduce(enterA1a(), {
            type: "choose",
            choiceId: "a1a_woodpile",
          });
          return { ...state, health: 3 };
        },
      },
      {
        label: "A1b sword two guards",
        setup: () => {
          let state = reduce(enterA1b(millPack), {
            type: "choose",
            choiceId: "a1b_sword",
          });
          state = reduce(state, { type: "encounterSelect", guardId: "g1" });
          state = reduce(state, {
            type: "encounterResolve",
            random: faces(1, 3),
          });
          state = reduce(state, { type: "encounterAdvance" });
          return { ...state, health: 6 };
        },
      },
      {
        label: "A1b trap",
        setup: () => {
          const state = reduce(enterA1b(trapPack), {
            type: "choose",
            choiceId: "a1b_trap",
          });
          return { ...state, health: 3 };
        },
      },
    ];

    for (const death of deaths) {
      let state = death.setup();
      const target = state.encounter?.guards.g1.active ? "g1" : "g2";
      const acting = (["g1", "g2"] as const).filter((id) => {
        const guard = state.encounter?.guards[id];
        return Boolean(guard?.active && guard.hp > 0 && !guard.held && !guard.trapped);
      });
      const dice = [1, ...acting.map(() => 6)];
      state = reduce(state, { type: "encounterSelect", guardId: target });
      state = reduce(state, { type: "encounterResolve", random: faces(...dice) });
      expect(state.health, death.label).toBe(0);
      expect(state.encounter?.phase, death.label).toBe("defeat");
      expect(state.encounter?.lastRound?.kalianHp.after, death.label).toBe(0);
      const revealed = reduce(state, { type: "encounterReveal" });
      const sceneId = revealed.encounter!.id;
      const texts = paragraphsOf(revealed, sceneId);
      expect(texts.at(-1), death.label).toBe(A1A_TEXT.defeat);
      expect(texts, death.label).not.toContain(A1A_TEXT.shelterLive);
      expect(texts, death.label).not.toContain(A1B_TEXT.afterShelter);
      expect(encounterMarkerLabel(revealed.encounter!), death.label).toBe(
        sceneId === "a1b" ? "Бой в избата · Поражение" : "Бой край хижата · Поражение",
      );
      expect(kindsAroundMarker(revealed).kinds, death.label).not.toContain(
        "encounterHeal",
      );
      expect(kindsAroundMarker(revealed).kinds, death.label).not.toContain("unwritten");
      const healed = reduce(revealed, {
        type: "encounterHeal",
        itemId: "herbal_kit",
        target: "kalian",
      });
      expect(healed.health, death.label).toBe(0);
    }
  });

  it("records two separate 3-damage hits and a split Kalian/other-guard round in both fights", () => {
    const startWoodpile = () =>
      reduce(enterA1a(), { type: "choose", choiceId: "a1a_woodpile" });
    const startSword = () =>
      reduce(enterA1b(millPack), { type: "choose", choiceId: "a1b_sword" });

    for (const start of [startWoodpile, startSword]) {
      let state = { ...start(), health: 20 };
      state = reduce(state, { type: "encounterSelect", guardId: "g1" });
      state = reduce(state, { type: "encounterResolve", random: faces(1, 3) });
      state = reduce(state, { type: "encounterAdvance" });
      const crushed = fightUntil(
        { ...state, health: 20 },
        [{ target: "g1", dice: [1, 6, 6] }],
      );
      expect(crushed.state.health).toBe(14);
      expect(crushed.log[0]?.taken).toBe(6);
      const clash = fightUntil(state, [{ target: "g1", dice: [3, 1, 6] }]);
      expect(clash.state.health).toBe(17);
      expect(clash.state.encounter?.guards.g1.hp).toBe(4);
      expect(clash.log[0]?.hits).toEqual([
        { from: "kalian", to: "g1", amount: 4 },
        { from: "g2", to: "kalian", amount: 3 },
      ]);
    }
  });
});

describe("defeat copy", () => {
  it("uses the approved fall line", () => {
    expect(A1A_TEXT.defeat).toBe("Коленете ти се подгъват и мечът ти се изплъзва. Последното, което чуваш, са стъпките на пазача над теб.");
    expect(UI.combatLoss).toBe("Поражение");
  });
});


