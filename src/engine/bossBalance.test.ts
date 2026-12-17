import { describe, expect, it } from "vitest";
import { A1A } from "@/content/a1a";
import { availableBossActions, RITE_WARN_ROUND, type BossItemId } from "@/content/bosses";
import { SCENE_BY_ID } from "@/content/scenes";
import { startA1aEncounter, startBossEncounter } from "@/engine/encounter";
import { reduce } from "./game";
import { revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";
import type { GameState } from "./types";

const N = 5000;

function mulberry32(seed: number) {
  let value = seed >>> 0;
  return () => {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

type Policy = "sword" | "careful" | "rite";

function pick(state: GameState, policy: Policy): BossItemId | undefined {
  if (policy === "sword" || !state.encounter || state.encounter.phase !== "combat") return undefined;
  const actions = availableBossActions(state);
  if (policy === "rite" && actions.includes("seal") && !state.flags.includes("seal_delayed")) {
    return "seal";
  }
  if (actions.includes("fire_mix")) return "fire_mix";
  if (state.encounter.bossKind?.startsWith("vael") && actions.includes("steel_mirror")) {
    return "steel_mirror";
  }
  if (state.encounter.bossEnraged && actions.includes("smoke_vial")) return "smoke_vial";
  if (state.health <= 8 && actions.includes("herbal_kit")) return "herbal_kit";
  return undefined;
}

function play(start: GameState, random: () => number, policy: Policy) {
  let state = start;
  const spent = { fire_mix: 0, smoke_vial: 0, herbal_kit: 0, steel_mirror: 0, seal: 0 };
  for (let guard = 0; guard < 40 && state.encounter?.phase === "combat" && state.health > 0; guard += 1) {
    if (state.encounter.lastResolvedRound === state.encounter.round) {
      state = reduce(state, { type: "encounterAdvance" });
      continue;
    }
    const item = pick(state, policy);
    if (item === "seal") spent.seal += 1;
    else if (item === "fire_mix" || item === "smoke_vial" || item === "herbal_kit" || item === "steel_mirror") {
      spent[item] += 1;
    }
    state = reduce(state, { type: "encounterResolve", random, itemId: item });
  }
  const victory = state.encounter?.phase === "victory";
  const dead = state.health <= 0;
  return { state, victory, dead, spent, round: state.encounter?.round ?? 0 };
}

function beginBoss(template: GameState): GameState {
  return startBossEncounter({
    ...template,
    encounter: null,
    flags: [...template.flags],
    inventory: { ...template.inventory },
  });
}

function template(input: {
  id: "edrian" | "vael";
  health: number;
  flags: string[];
  inventory?: Record<string, number>;
  atRite?: boolean;
}): GameState {
  const sceneId = input.id === "edrian" && input.atRite !== false ? "rite_edrian" : input.id;
  const visited = input.atRite === false ? [sceneId] : ["rite", sceneId];
  return {
    ...createInitialState(),
    sceneId,
    visited,
    appliedEnter: visited,
    equipmentConfirmed: true,
    health: input.health,
    flags: input.flags,
    inventory: input.inventory ?? {},
  };
}

function singleGuard(health: number): GameState {
  const started = startA1aEncounter(
    { ...createInitialState(), sceneId: "a1a", health, equipmentConfirmed: true },
    "woodpile",
  );
  const encounter = started.encounter!;
  return {
    ...started,
    encounter: {
      ...encounter,
      guards: {
        ...encounter.guards,
        g2: { ...encounter.guards.g2, hp: 0, active: false, joinsAtRound: null },
      },
    },
  };
}

type Summary = {
  name: string;
  source: string;
  bossWin: number;
  riteStopped: number;
  sealStop: number;
  timelyKill: number;
  lateKill: number;
  survival: number;
  death: number;
  medianRounds: number;
  medianLifeLost: number;
  items: string;
};

function summarize(
  name: string,
  source: string,
  make: () => GameState,
  policy: Policy,
  seed: number,
  rite: boolean,
): Summary {
  let bossWin = 0;
  let riteStopped = 0;
  let sealStop = 0;
  let timelyKill = 0;
  let lateKill = 0;
  let survival = 0;
  let death = 0;
  const rounds: number[] = [];
  const lifeLost: number[] = [];
  const survivorLoss: number[] = [];
  const items = { fire_mix: 0, smoke_vial: 0, herbal_kit: 0, seal: 0 };
  for (let i = 0; i < N; i += 1) {
    const start = make();
    const startLife = start.health;
    const result = play(start, mulberry32(seed + i * 17), policy);
    if (result.victory) {
      bossWin += 1;
      rounds.push(result.round);
    }
    if (result.dead) death += 1;
    if (result.state.health > 0) survival += 1;
    lifeLost.push(startLife - result.state.health);
    if (result.state.health > 0) survivorLoss.push(startLife - result.state.health);
    const opened = result.state.flags.includes("rite_open");
    const sealed = result.spent.seal >= 2;
    const timely = Boolean(result.victory && !opened);
    if (sealed) sealStop += 1;
    if (timely) timelyKill += 1;
    if (result.victory && opened) lateKill += 1;
    if (rite && (timely || sealed)) riteStopped += 1;
    items.fire_mix += result.spent.fire_mix;
    items.smoke_vial += result.spent.smoke_vial;
    items.herbal_kit += result.spent.herbal_kit;
    items.seal += result.spent.seal;
  }
  const rate = (count: number) => Math.round((count / N) * 1000) / 10;
  const summary: Summary = {
    name,
    source,
    bossWin: rate(bossWin),
    riteStopped: rate(riteStopped),
    sealStop: rate(sealStop),
    timelyKill: rate(timelyKill),
    lateKill: resultShare(lateKill, bossWin),
    survival: rate(survival),
    death: rate(death),
    medianRounds: median(rounds),
    medianLifeLost: median(survivorLoss),
    items: `огън ${items.fire_mix / N}, дим ${items.smoke_vial / N}, билки ${items.herbal_kit / N}, печат ${items.seal / N}`,
  };
  console.log(JSON.stringify(summary));
  return summary;
}

function resultShare(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

const PREPARED = {
  herbal_kit: 1,
  smoke_vial: 1,
  fire_mix: 1,
  steel_mirror: 1,
};

describe("boss balance", () => {
  it("measures guards, Edrian and both Vaels", () => {
    const guard = summarize(
      "пазач, пълен, меч",
      "изолиран един пазач",
      () => singleGuard(24),
      "sword",
      11,
      false,
    );
    expect(guard.bossWin).toBeGreaterThan(90);

    const edrianSword = summarize(
      "Едран обред, 24, меч",
      "изолиран пълен живот",
      () => beginBoss(template({ id: "edrian", health: 24, flags: [] })),
      "sword",
      21,
      true,
    );
    expect(edrianSword.bossWin).toBeGreaterThanOrEqual(30);
    expect(edrianSword.bossWin).toBeLessThanOrEqual(80);
    expect(edrianSword.death).toBeGreaterThanOrEqual(10);
    expect(edrianSword.medianRounds).toBe(RITE_WARN_ROUND);
    expect(edrianSword.lateKill).toBeGreaterThanOrEqual(15);
    expect(edrianSword.lateKill).toBeLessThanOrEqual(70);

    const edrianCare = summarize(
      "Едран обред, 24, предмети",
      "изолиран пълен живот",
      () => beginBoss(template({ id: "edrian", health: 24, flags: ["alden_seal"], inventory: PREPARED })),
      "careful",
      31,
      true,
    );
    expect(edrianCare.survival).toBeGreaterThanOrEqual(edrianSword.survival + 20);

    const edrianRite = summarize(
      "Едран обред, 24, печат преди меча",
      "изолиран, познат печат",
      () => beginBoss(template({ id: "edrian", health: 24, flags: ["alden_seal"], inventory: PREPARED })),
      "rite",
      41,
      true,
    );
    expect(edrianRite.sealStop).toBeGreaterThan(edrianSword.sealStop);

    summarize(
      "Едран обред, 18, меч",
      "изолиран, рана −6",
      () => beginBoss(template({ id: "edrian", health: 18, flags: [] })),
      "sword",
      51,
      true,
    );

    summarize(
      "Едран обред, 12, без предмети",
      "изолиран изразходван",
      () => beginBoss(template({ id: "edrian", health: 12, flags: [] })),
      "sword",
      61,
      true,
    );

    const human = summarize(
      "Ваел човек, 24, меч",
      "изолиран след навременно прекъсване",
      () => beginBoss(template({ id: "vael", health: 24, flags: ["edran_cut", "seal_delayed"] })),
      "sword",
      71,
      false,
    );
    expect(human.bossWin).toBeGreaterThanOrEqual(80);
    expect(human.bossWin).toBeLessThanOrEqual(95);

    const spirit = summarize(
      "Ваел дух, 24, меч, без съюзник",
      "изолиран пълен живот",
      () => beginBoss(template({ id: "vael", health: 24, flags: ["rite_failed"] })),
      "sword",
      81,
      false,
    );
    expect(spirit.bossWin).toBeGreaterThanOrEqual(20);
    expect(spirit.bossWin).toBeLessThanOrEqual(45);

    const spiritReady = summarize(
      "Ваел дух, 24, предмети и Алден",
      "изолиран подготвен",
      () =>
        beginBoss(
          template({
            id: "vael",
            health: 24,
            flags: ["rite_failed", "met_alden"],
            inventory: PREPARED,
          }),
        ),
      "careful",
      91,
      false,
    );
    expect(spiritReady.bossWin).toBeGreaterThanOrEqual(spirit.bossWin + 20);

    const landWound = summarize(
      "Ваел дух, 18, меч, без съюзник",
      "изолиран като неуспешната проверка −6 по сушата",
      () => beginBoss(template({ id: "vael", health: 18, flags: ["rite_failed"] })),
      "sword",
      111,
      false,
    );
    expect(landWound.bossWin).toBeGreaterThanOrEqual(8);

    summarize(
      "Ваел дух, 12, без предмети и без отстъпление",
      "изолиран, не е маршрут",
      () => beginBoss(template({ id: "vael", health: 12, flags: ["rite_failed"] })),
      "careful",
      101,
      false,
    );

    const rite = SCENE_BY_ID.rite;
    expect(rite?.choices?.find((choice) => choice.id === "rite_brazier")?.requires).toBeUndefined();
    expect(rite?.choices?.find((choice) => choice.id === "rite_strike")?.requires).toBeUndefined();
    expect(A1A.kalianDamage).toBe(4);
  }, 120000);

  it("kills a guard and both bosses with hostile dice", () => {
    const losing = () => {
      let index = 0;
      return () => (index++ % 2 === 0 ? 0 : 0.99);
    };
    let guard = singleGuard(24);
    for (let round = 0; round < 12 && guard.encounter?.phase === "combat"; round += 1) {
      guard = reduce(guard, { type: "encounterResolve", random: losing() });
      if (guard.encounter?.phase === "combat") guard = reduce(guard, { type: "encounterAdvance" });
    }
    expect(guard.health).toBe(0);
    expect(guard.encounter?.phase).toBe("defeat");

    let edrian = beginBoss(template({ id: "edrian", health: 24, flags: [] }));
    for (let round = 0; round < 12 && edrian.encounter?.phase === "combat"; round += 1) {
      edrian = reduce(edrian, { type: "encounterResolve", random: losing() });
      if (edrian.encounter?.phase === "combat") edrian = reduce(edrian, { type: "encounterAdvance" });
    }
    expect(edrian.health).toBe(0);

    let vael = beginBoss(template({ id: "vael", health: 24, flags: ["rite_failed"] }));
    for (let round = 0; round < 16 && vael.encounter?.phase === "combat"; round += 1) {
      vael = reduce(vael, { type: "encounterResolve", random: losing() });
      if (vael.encounter?.phase === "combat") vael = reduce(vael, { type: "encounterAdvance" });
    }
    expect(vael.health).toBe(0);
  });

  it("reaches the rite fights from the three roads without a seal or a combat item", () => {
    let state = revealLinearContinuations(createInitialState());
    for (const itemId of ["antidote", "rope_hook", "lockpicks", "leg_trap", "signal_flare", "herbal_kit"]) {
      state = reduce(state, { type: "draft", itemId, delta: 1 });
    }
    state = reduce(state, { type: "confirmLoadout" });
    state = reduce(state, { type: "choose", choiceId: "choose_a", random: () => 0.9 });
    state = reduce(state, { type: "choose", choiceId: "a3", random: () => 0.9 });
    state = reduce(state, { type: "choose", choiceId: "a3a", random: () => 0.9 });
    const land = reduce(state, { type: "choose", choiceId: "kilns_low_building", random: () => 0.9 });
    expect(land.sceneId).toBe("kilns_low_building");
    expect(land.health).toBe(24);
    const boat = reduce(state, { type: "choose", choiceId: "kilns_watch", random: () => 0.9 });
    const onBoat = reduce(boat, { type: "choose", choiceId: "kilns_boat", random: () => 0.9 });
    expect(onBoat.flags).toContain("witnessed_ramp");
    const onPath = reduce(boat, { type: "choose", choiceId: "kilns_path", random: () => 0.9 });
    expect(onPath.flags).toContain("witnessed_ramp");
  });
});
