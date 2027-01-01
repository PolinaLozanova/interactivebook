import { knowsEdran } from "@/content/kilnsGuard";
import { hitsLeft, isShortFightId, SHORT_FIGHTS, shortFight } from "@/content/shortFights";
import { A1A, A1A_TEXT, classifyDerenRoll } from "@/content/a1a";
import { A1B_TEXT } from "@/content/a1b";
import { A1C_TEXT, classifyA1cSwordRoll } from "@/content/a1c";
import {
  C1A_SCENE_ID,
  C1A_TEXT,
  isC1aEncounterId,
  type C1aDrainBranch,
} from "@/content/c1a";
import {
  addFlag,
  availableBossActions,
  BOSS_FIRE,
  BOSS_FIRE_LINE,
  bossRoundNote,
  bossStats,
  isBossId,
  isEdrianId,
  openingBlow,
  RITE_WARN_ROUND,
  ritePreparations,
  vaelKind,
  type BossItemId,
} from "@/content/bosses";
import { SCENE_BY_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import {
  chooseCombatTarget,
  damageTaken,
  resolveEncounterRound,
  rollDie,
} from "./combat";
import { consume, heal, qtyOf } from "./inventory";
import type {
  A1aEncounter,
  A1aGuard,
  A1aGuardId,
  A1aRoundLog,
  EncounterId,
  GameState,
  HutCareId,
  ReadingCursor,
} from "./types";

const GUARD_IDS: A1aGuardId[] = ["g1", "g2"];

function makeGuard(
  joinsAtRound: number | null,
  held: boolean,
  active: boolean,
  trapped = false,
): A1aGuard {
  return {
    hp: A1A.guardHp,
    active,
    held,
    trapped,
    joinsAtRound,
  };
}

function absentGuard(): A1aGuard {
  return {
    hp: 0,
    active: false,
    held: false,
    trapped: false,
    joinsAtRound: null,
  };
}

function blankEncounter(
  id: EncounterId,
  branch: A1aEncounter["branch"],
  guards: A1aEncounter["guards"],
): A1aEncounter {
  return {
    id,
    branch,
    derenStatus: "original",
    derenTreated: false,
    clothAid: false,
    careOffered: [],
    careUsed: [],
    combatStarted: false,
    round: 1,
    phase: "combat",
    selectedTarget: null,
    lastResolvedRound: 0,
    lastRound: null,
    rounds: [],
    aftermathRevealed: false,
    guards,
  };
}

function outOfFight(guard: A1aGuard): boolean {
  return guard.held || guard.trapped;
}

export function startBossEncounter(state: GameState): GameState {
  if (!isEdrianId(state.sceneId) && state.sceneId !== "vael") return state;
  if (state.encounter?.id === state.sceneId) return state;
  const id = state.sceneId;
  const kind = id === "vael" ? vaelKind(state.flags) : "edrian";
  const stats = bossStats({ kind, flags: state.flags, round: 1 });
  // The night wound stays with him until the rite.
  const life = id === "rite_edrian" ? Math.min(stats.hp, state.edrianHp ?? stats.hp) : stats.hp;
  const prepared = id === "rite_edrian" ? ritePreparations(state) * A1A.kalianDamage : 0;
  const hp = Math.max(1, life - prepared - openingBlow(kind, state.flags));
  const encounter = blankEncounter(id, "sword", {
    g1: { ...makeGuard(null, false, true), hp },
    g2: absentGuard(),
  });
  return {
    ...state,
    encounter: syncEncounterTarget({
      ...encounter,
      combatStarted: true,
      bossKind: kind,
      bossAtRite: id === "rite_edrian",
      bossNamed: knowsEdran(state),
      bossMaxHp: stats.hp,
      bossSealHits: 0,
      bossEnraged: false,
      bossMirrorUsed: false,
      bossRecordUsed: false,
      bossFireUsed: false,
    }),
  };
}

export function startShortFight(state: GameState): GameState {
  const id = state.sceneId;
  if (!isShortFightId(id) || state.encounter?.id === id) return state;
  const encounter = blankEncounter(id, "sword", {
    g1: { ...makeGuard(null, false, true), hp: SHORT_FIGHTS[id].foeHp },
    g2: absentGuard(),
  });
  return { ...state, encounter: syncEncounterTarget({ ...encounter, combatStarted: true }) };
}

export function startC1cEncounter(state: GameState): GameState {
  const encounter = blankEncounter("c1c", "ambush", {
    g1: { ...makeGuard(null, false, true), hp: A1A.guardHp - A1A.kalianDamage },
    g2: absentGuard(),
  });
  return {
    ...state,
    encounter: syncEncounterTarget({ ...encounter, combatStarted: true }),
  };
}

export function startA1aEncounter(
  state: GameState,
  branch: "ditch" | "woodpile",
): GameState {
  if (state.encounter?.id === "a1a") return state;

  const ditch = branch === "ditch";
  const encounter: A1aEncounter = {
    id: "a1a",
    branch,
    derenStatus: "original",
    derenTreated: false,
    clothAid: false,
    careOffered: [],
    careUsed: [],
    combatStarted: !ditch,
    round: 1,
    phase: "combat",
    selectedTarget: null,
    lastResolvedRound: 0,
    lastRound: null,
    rounds: [],
    aftermathRevealed: false,
    guards: {
      g1: makeGuard(1, false, true),
      g2: makeGuard(2, false, false),
    },
  };

  return {
    ...state,
    encounter: syncEncounterTarget(encounter),
  };
}

export function rollA1aDeren(state: GameState, random = Math.random): GameState {
  const encounter = state.encounter;
  if (!encounter || encounter.derenRoll != null || encounter.combatStarted) {
    return state;
  }

  if (encounter.id === "a1c" && encounter.branch === "sword") {
    const derenRoll = rollDie(random);
    const derenStatus = classifyA1cSwordRoll(derenRoll);
    const flags = [...state.flags];
    if (derenStatus === "dead" && !flags.includes("deren_dead")) {
      flags.push("deren_dead");
    }
    return {
      ...state,
      flags,
      encounter: { ...encounter, derenRoll, derenStatus },
    };
  }

  if (encounter.id !== "a1a" || encounter.branch !== "ditch") {
    return state;
  }

  const derenRoll = rollDie(random);
  const derenStatus = classifyDerenRoll(derenRoll);
  const g2 =
    derenStatus === "original"
      ? { ...makeGuard(null, true, false), hp: 0 }
      : makeGuard(2, false, false);
  const flags = [...state.flags];
  if (derenStatus === "dead" && !flags.includes("deren_dead")) {
    flags.push("deren_dead");
  }
  if (derenStatus === "new_injury" && !flags.includes("deren_new_injury")) {
    flags.push("deren_new_injury");
  }

  return {
    ...state,
    flags,
    encounter: {
      ...encounter,
      derenRoll,
      derenStatus,
      guards: { ...encounter.guards, g2 },
    },
  };
}

export function startA1cEncounter(
  state: GameState,
  branch: "rasp" | "sword",
): GameState {
  if (state.encounter?.id === "a1c") return state;

  const rasp = branch === "rasp";
  const encounter: A1aEncounter = {
    id: "a1c",
    branch,
    derenStatus: "original",
    derenTreated: false,
    clothAid: false,
    careOffered: [],
    careUsed: [],
    combatStarted: rasp,
    round: 1,
    phase: "combat",
    selectedTarget: null,
    lastResolvedRound: 0,
    lastRound: null,
    rounds: [],
    aftermathRevealed: false,
    guards: rasp
      ? {
          g1: makeGuard(1, false, true),
          g2: makeGuard(null, false, false),
        }
      : {
          g1: makeGuard(1, false, true),
          g2: makeGuard(1, false, true),
        },
  };

  const flags = [...state.flags];
  if (!flags.includes("hut_alarm")) flags.push("hut_alarm");

  return {
    ...state,
    encounter: syncEncounterTarget(encounter),
    flags,
  };
}

export function beginA1aCombat(state: GameState): GameState {
  const encounter = state.encounter;
  if (!encounter || encounter.combatStarted) return state;
  if (needsPreCombatRoll(encounter) && encounter.derenRoll == null) return state;
  if (encounter.branch === "quiet") {
    const quiet: GameState = {
      ...state,
      encounter: {
        ...encounter,
        combatStarted: true,
        phase: "victory",
        aftermathRevealed: true,
      },
    };
    return quiet;
  }
  return {
    ...state,
    encounter: syncEncounterTarget({ ...encounter, combatStarted: true }),
  };
}

export function needsPreCombatRoll(encounter: A1aEncounter): boolean {
  if (encounter.combatStarted) return false;
  return (
    (encounter.id === "a1a" && encounter.branch === "ditch") ||
    (encounter.id === "a1c" && encounter.branch === "sword")
  );
}

export function needsDerenCheck(encounter: A1aEncounter): boolean {
  return needsPreCombatRoll(encounter) && !encounter.combatStarted;
}

export function isMillEncounter(encounter: A1aEncounter | null): boolean {
  return Boolean(
    encounter &&
      (encounter.id === C1A_SCENE_ID && encounter.branch === "forest"),
  );
}

export function startC1aDrainEncounter(
  state: GameState,
  branch: C1aDrainBranch,
): GameState {
  if (state.encounter?.id === C1A_SCENE_ID) return state;
  const flags = [...state.flags];
  if (branch === "trap" && !flags.includes("c1a_used_trap")) {
    flags.push("c1a_used_trap");
  }
  if (!flags.includes("c1a_drain_branch")) {
    flags.push(branch === "trap" ? "c1a_drain_trap" : "c1a_drain_sword");
  }
  const encounter: A1aEncounter = {
    id: C1A_SCENE_ID,
    branch,
    derenStatus: "original",
    derenTreated: false,
    clothAid: false,
    careOffered: [],
    careUsed: [],
    combatStarted: true,
    round: 1,
    phase: "combat",
    selectedTarget: null,
    lastResolvedRound: 0,
    lastRound: null,
    rounds: [],
    aftermathRevealed: false,
    guards:
      branch === "trap"
        ? {
            g1: makeGuard(null, false, false, true),
            g2: makeGuard(1, false, true),
          }
        : {
            g1: makeGuard(1, false, true),
            g2: makeGuard(2, false, false),
          },
  };
  return {
    ...state,
    flags,
    encounter: syncEncounterTarget(encounter),
  };
}

function chainC1aForest(encounter: A1aEncounter): A1aEncounter {
  return syncEncounterTarget({
    ...encounter,
    branch: "forest",
    combatStarted: true,
    phase: "combat",
    round: 1,
    lastResolvedRound: 0,
    lastRound: null,
    rounds: [],
    aftermathRevealed: false,
    selectedTarget: null,
    careOffered: [],
    careUsed: [],
    guards: {
      g1: makeGuard(1, false, true),
      g2: absentGuard(),
    },
  });
}

export function startA1bEncounter(
  state: GameState,
  branch: "trap" | "sword",
): GameState {
  if (state.encounter?.id === "a1b") return state;

  const encounter: A1aEncounter = {
    id: "a1b",
    branch,
    derenStatus: "original",
    derenTreated: false,
    clothAid: false,
    careOffered: [],
    careUsed: [],
    combatStarted: true,
    round: 1,
    phase: "combat",
    selectedTarget: null,
    lastResolvedRound: 0,
    lastRound: null,
    rounds: [],
    aftermathRevealed: false,
    guards:
      branch === "trap"
        ? {
            g1: makeGuard(null, false, false, true),
            g2: makeGuard(1, false, true),
          }
        : {
            g1: makeGuard(1, false, true),
            g2: makeGuard(2, false, false),
          },
  };

  const flags = [...state.flags];
  if (!flags.includes("hut_alarm")) flags.push("hut_alarm");
  if (branch === "trap" && !flags.includes("guard_saw_kalian")) {
    flags.push("guard_saw_kalian");
  }

  return {
    ...state,
    encounter: syncEncounterTarget(encounter),
    flags,
  };
}

export function selectA1aTarget(state: GameState, guardId: A1aGuardId): GameState {
  const encounter = state.encounter;
  if (!encounter || encounter.phase !== "combat" || !encounter.combatStarted) {
    return state;
  }
  if (encounter.lastResolvedRound === encounter.round) return state;
  const guard = encounter.guards[guardId];
  if (!guard?.active || guard.hp <= 0 || outOfFight(guard)) return state;
  return {
    ...state,
    encounter: { ...encounter, selectedTarget: guardId },
  };
}

export function advanceA1aRound(state: GameState): GameState {
  const encounter = state.encounter;
  if (!encounter || encounter.phase !== "combat" || !encounter.combatStarted) {
    return state;
  }
  if (encounter.lastResolvedRound !== encounter.round) return state;
  const round = encounter.round + 1;
  if (raspGuardOutside(encounter)) {
    const guards = { ...encounter.guards };
    if (guards.g1.hp <= 0) {
      guards.g2 = { ...guards.g2, active: true };
    }
    return { ...state, encounter: syncEncounterTarget({ ...encounter, guards, round }) };
  }
  return { ...state, encounter: activateRound(encounter, round) };
}

export function revealEncounterAftermath(state: GameState): GameState {
  const encounter = state.encounter;
  if (!encounter) return state;
  if (encounter.phase !== "victory" && encounter.phase !== "defeat") {
    return state;
  }
  if (encounter.aftermathRevealed) return state;
  let revealed: GameState = {
    ...state,
    encounter: { ...encounter, aftermathRevealed: true },
  };
  if (
    encounter.id === C1A_SCENE_ID &&
    encounter.phase === "victory" &&
    (encounter.branch === "trap" || encounter.branch === "sword")
  ) {
    const flags = revealed.flags.includes("c1a_drain_won")
      ? revealed.flags
      : [...revealed.flags, "c1a_drain_won"];
    return {
      ...revealed,
      flags,
      encounter: chainC1aForest({
        ...revealed.encounter!,
        aftermathRevealed: false,
      }),
    };
  }
  return {
    ...revealed,
    encounter: {
      ...revealed.encounter!,
      careOffered: listHutCareOptions(revealed),
    },
  };
}

function scheduledReinforcement(encounter: A1aEncounter, round: number): boolean {
  return GUARD_IDS.some((id) => {
    const guard = encounter.guards[id];
    return (
      guard.hp > 0 &&
      !outOfFight(guard) &&
      !guard.active &&
      guard.joinsAtRound != null &&
      guard.joinsAtRound > round
    );
  });
}

export function livingActive(encounter: A1aEncounter): A1aGuardId[] {
  return GUARD_IDS.filter((id) => {
    const guard = encounter.guards[id];
    return guard.active && guard.hp > 0 && !outOfFight(guard);
  });
}

export function syncEncounterTarget(
  encounter: A1aEncounter,
  joined: A1aGuardId[] = [],
): A1aEncounter {
  if (encounter.phase !== "combat" || !encounter.combatStarted) {
    return { ...encounter, selectedTarget: null };
  }
  if (encounter.lastResolvedRound === encounter.round) {
    return { ...encounter, selectedTarget: null };
  }
  return {
    ...encounter,
    selectedTarget: chooseCombatTarget(
      livingActive(encounter),
      encounter.selectedTarget,
      joined,
    ),
  };
}

function activateRound(encounter: A1aEncounter, round: number): A1aEncounter {
  const guards = { ...encounter.guards };
  const joined: A1aGuardId[] = [];
  for (const id of GUARD_IDS) {
    const guard = guards[id];
    if (
      guard.hp > 0 &&
      !outOfFight(guard) &&
      !guard.active &&
      guard.joinsAtRound === round
    ) {
      guards[id] = { ...guard, active: true };
      joined.push(id);
    }
  }
  return syncEncounterTarget({ ...encounter, guards, round }, joined);
}

export function raspGuardOutside(encounter: A1aEncounter): boolean {
  return encounter.id === "a1c" && encounter.branch === "rasp" &&
    encounter.guards.g2.hp > 0 && !encounter.guards.g2.active;
}

function isVictory(encounter: A1aEncounter): boolean {
  if (raspGuardOutside(encounter)) return false;
  return (
    livingActive(encounter).length === 0 &&
    !scheduledReinforcement(encounter, encounter.round)
  );
}


function applyBossFire(state: GameState, ready: A1aEncounter): GameState {
  const used = consume(state.inventory, "fire_mix");
  if (!used.ok) return state;
  const before = ready.guards.g1.hp;
  const after = Math.max(0, before - BOSS_FIRE);
  const guards = {
    ...ready.guards,
    g1: { ...ready.guards.g1, hp: after, active: after > 0 },
  };
  const base: A1aEncounter = { ...ready, guards, bossFireUsed: true };
  if (after > 0) {
    return {
      ...state,
      inventory: used.inventory,
      encounter: syncEncounterTarget(base),
    };
  }
  const lastRound: A1aRoundLog = {
    round: ready.round,
    targetId: "g1",
    participants: [],
    hits: [{ from: "kalian", to: "g1", amount: BOSS_FIRE }],
    note: BOSS_FIRE_LINE,
    kalianHp: { before: state.health, after: state.health },
    guardHp: {
      g1: { before, after: 0 },
      g2: { before: ready.guards.g2.hp, after: ready.guards.g2.hp },
    },
  };
  return {
    ...state,
    inventory: used.inventory,
    encounter: {
      ...base,
      phase: "victory",
      lastRound,
      rounds: [...(ready.rounds ?? []), lastRound],
      lastResolvedRound: ready.round,
      selectedTarget: null,
    },
  };
}

function resolveBossRound(
  state: GameState,
  random: () => number,
  itemId?: BossItemId,
): GameState {
  const encounter = state.encounter;
  if (!encounter || !isBossId(encounter.id)) return state;
  if (encounter.phase !== "combat" || !encounter.combatStarted) return state;
  if (encounter.lastResolvedRound === encounter.round) return state;
  const ready = syncEncounterTarget(encounter);
  if (!ready.selectedTarget) return state;
  if (itemId && !availableBossActions({ ...state, encounter: ready }).includes(itemId)) {
    return state;
  }
  if (itemId === "fire_mix") return applyBossFire(state, ready);

  const kind = ready.bossKind ?? (isEdrianId(ready.id) ? "edrian" : "vael_spirit");
  const enraged = kind === "edrian" && Boolean(ready.bossEnraged);
  const mirror = itemId === "steel_mirror";
  let next = state;
  let skipAttack = false;
  let skipEnemy = false;
  if (itemId === "herbal_kit") {
    const used = consume(state.inventory, "herbal_kit");
    if (!used.ok) return state;
    next = {
      ...state,
      inventory: used.inventory,
      health: heal(state.health, A1A.herbalHeal, state.maxHealth),
    };
    skipAttack = true;
  } else if (itemId === "smoke_vial") {
    const used = consume(state.inventory, "smoke_vial");
    if (!used.ok) return state;
    next = { ...state, inventory: used.inventory };
    skipAttack = true;
    skipEnemy = true;
  } else if (itemId === "record") {
    skipEnemy = true;
  } else if (itemId === "seal") {
    if (next.flags.includes("rite_open")) return state;
    skipAttack = true;
    skipEnemy = true;
  }

  const stats = bossStats({
    kind,
    flags: next.flags,
    round: ready.round,
    enraged,
    mirror,
  });
  const resolved = resolveEncounterRound({
    attacker: {
      id: "kalian",
      skill: next.combatSkill,
      damage: A1A.kalianDamage,
    },
    targetId: ready.selectedTarget,
    enemies: livingActive(ready).map((id) => ({
      id,
      skill: stats.skill,
      damage: stats.damage,
    })),
    random,
    skipAttack,
    skipEnemy,
  });
  const participants = resolved.participants as A1aRoundLog["participants"];
  const hits = resolved.hits as A1aRoundLog["hits"];
  const guards = { ...ready.guards };
  for (const hit of hits) {
    if (hit.to === "kalian") continue;
    const id = hit.to as A1aGuardId;
    const hp = Math.max(0, guards[id].hp - hit.amount);
    guards[id] = { ...guards[id], hp, active: hp > 0 && guards[id].active };
  }
  const health = Math.max(0, next.health - damageTaken(hits, "kalian"));
  let sealHits = ready.bossSealHits ?? 0;
  if (itemId === "seal" && !next.flags.includes("rite_open")) {
    sealHits += 1;
    if (sealHits >= 2) next = addFlag(next, "seal_delayed");
  }
  const note = bossRoundNote({ kind, atRite: Boolean(ready.bossAtRite), enraged, action: itemId, sealHits, round: ready.round, flags: next.flags });
  const lastRound: A1aRoundLog = {
    round: ready.round,
    targetId: ready.selectedTarget,
    participants,
    hits,
    ...(note ? { note } : {}),
    kalianHp: { before: next.health, after: health },
    guardHp: {
      g1: { before: ready.guards.g1.hp, after: guards.g1.hp },
      g2: { before: ready.guards.g2.hp, after: guards.g2.hp },
    },
  };
  let nextEncounter: A1aEncounter = {
    ...ready,
    guards,
    lastRound,
    rounds: [...(ready.rounds ?? []), lastRound],
    lastResolvedRound: ready.round,
    selectedTarget: null,
    bossSealHits: sealHits,
    bossEnraged:
      Boolean(ready.bossEnraged) ||
      (kind === "edrian" && hits.some((hit) => hit.from === "kalian" && hit.amount > 0)),
    bossMirrorUsed: Boolean(ready.bossMirrorUsed) || mirror,
    bossRecordUsed: Boolean(ready.bossRecordUsed) || itemId === "record",
  };
  if (health <= 0) {
    return { ...next, health: 0, encounter: { ...nextEncounter, phase: "defeat" } };
  }
  const edrianAlive = guards.g1.hp > 0;
  if (isVictory({ ...nextEncounter, guards })) {
    nextEncounter = { ...nextEncounter, phase: "victory" };
  } else if (
    kind === "edrian" &&
    ready.bossAtRite &&
    edrianAlive &&
    !next.flags.includes("seal_delayed") &&
    ready.round >= RITE_WARN_ROUND
  ) {
    next = addFlag(next, "rite_open");
  }
  return { ...next, health, encounter: nextEncounter };
}

export function resolveA1aRound(
  state: GameState,
  random = Math.random,
  itemId?: BossItemId,
): GameState {
  const encounter = state.encounter;
  if (encounter && isBossId(encounter.id)) {
    return resolveBossRound(state, random, itemId);
  }
  if (!encounter || encounter.phase !== "combat" || !encounter.combatStarted) {
    return state;
  }
  if (encounter.lastResolvedRound === encounter.round) return state;
  const ready = syncEncounterTarget(encounter);
  const targetId = ready.selectedTarget;
  if (!targetId) return state;
  const target = ready.guards[targetId];
  if (!target?.active || target.hp <= 0) return state;

  if (itemId === "smoke_vial") return state;
  const nextState = state;
  const short = shortFight(ready.id);
  const active = livingActive(ready);
  const resolved = resolveEncounterRound({
    attacker: {
      id: "kalian",
      skill: nextState.combatSkill,
      damage: short?.kalianDamage ?? A1A.kalianDamage,
    },
    targetId,
    enemies: active.map((id) => ({
      id,
      skill: short?.foeSkill ?? A1A.guardSkill,
      damage: short?.foeDamage ?? A1A.guardDamage,
    })),
    random,
  });
  const participants = resolved.participants as A1aRoundLog["participants"];
  const hits = resolved.hits as A1aRoundLog["hits"];
  const damageToKalian = damageTaken(hits, "kalian");

  const guards = { ...ready.guards };
  for (const hit of hits) {
    if (hit.to === "kalian") continue;
    const id = hit.to as A1aGuardId;
    const nextHp = Math.max(0, guards[id].hp - hit.amount);
    guards[id] = {
      ...guards[id],
      hp: nextHp,
      active: nextHp > 0 && guards[id].active,
    };
  }

  // The one with the knife never kills him: the second hit ends the fight in another way.
  const health = short
    ? Math.max(1, nextState.health - (short.wooden ? 0 : damageToKalian))
    : Math.max(0, nextState.health - damageToKalian);
  const lastRound: A1aRoundLog = {
    round: encounter.round,
    targetId,
    participants,
    hits,
    kalianHp: { before: nextState.health, after: health },
    guardHp: {
      g1: { before: ready.guards.g1.hp, after: guards.g1.hp },
      g2: { before: ready.guards.g2.hp, after: guards.g2.hp },
    },
  };

  let nextEncounter: A1aEncounter = {
    ...ready,
    guards,
    lastRound,
    rounds: [...(ready.rounds ?? []), lastRound],
    lastResolvedRound: ready.round,
    selectedTarget: null,
  };

  if (health <= 0) {
    nextEncounter = { ...nextEncounter, phase: "defeat" };
    return { ...nextState, health: 0, encounter: nextEncounter };
  }

  if (short && hitsLeft(nextEncounter) === 0) {
    return { ...nextState, health, encounter: { ...nextEncounter, phase: "defeat" } };
  }

  if (isVictory(nextEncounter)) {
    nextEncounter = { ...nextEncounter, phase: "victory" };
    return { ...nextState, health, encounter: nextEncounter };
  }

  return { ...nextState, health, encounter: nextEncounter };
}

function withCareUsed(encounter: A1aEncounter, id: HutCareId): A1aEncounter {
  if (encounter.careUsed.includes(id)) return encounter;
  return { ...encounter, careUsed: [...encounter.careUsed, id] };
}

export function healA1a(
  state: GameState,
  itemId: "herbal_kit",
  target: "kalian" | "deren",
): GameState {
  const encounter = state.encounter;
  if (!encounter || encounter.phase !== "victory") return state;
  if (hutCareLocked(state)) return state;
  if (
    isMillEncounter(encounter) &&
    (target !== "kalian" || itemId !== "herbal_kit")
  ) {
    return state;
  }
  if (encounter.id === "a1c" && encounter.derenStatus === "dead") return state;

  if (target === "deren") {
    if (itemId !== "herbal_kit") return state;
    if (encounter.derenStatus !== "new_injury" || encounter.derenTreated) {
      return state;
    }
    const used = consume(state.inventory, "herbal_kit");
    if (!used.ok) return state;
    return {
      ...state,
      inventory: used.inventory,
      encounter: { ...withCareUsed(encounter, "treat"), derenTreated: true },
    };
  }

  if (state.health >= state.maxHealth) return state;
  if (itemId !== "herbal_kit") return state;
  if (qtyOf(state.inventory, itemId) < 1) return state;
  const used = consume(state.inventory, itemId);
  if (!used.ok) return state;
  return {
    ...state,
    inventory: used.inventory,
    health: heal(state.health, A1A.herbalHeal, state.maxHealth),
    encounter: withCareUsed(encounter, "herbal"),
  };
}

export function aidDerenWithCloth(state: GameState): GameState {
  const encounter = state.encounter;
  if (!encounter || encounter.phase !== "victory") return state;
  if (hutCareLocked(state)) return state;
  if (encounter.derenStatus !== "new_injury" || encounter.derenTreated) {
    return state;
  }
  if (encounter.clothAid) return state;
  return {
    ...state,
    encounter: { ...withCareUsed(encounter, "cloth"), clothAid: true },
  };
}

export function a1aDerenConsequence(encounter: A1aEncounter): string | null {
  const lines = preCombatParagraphs(encounter);
  return lines.length ? lines.join(" ") : null;
}

export function preCombatParagraphs(encounter: A1aEncounter): string[] {
  if (encounter.id === "a1a" && encounter.branch === "ditch") {
    if (encounter.derenStatus === "original") return [A1A_TEXT.ditchHold];
    if (encounter.derenStatus === "new_injury") return [A1A_TEXT.ditchWound];
    return [A1A_TEXT.ditchDeath];
  }
  if (encounter.id === "a1c" && encounter.branch === "sword") {
    if (encounter.derenRoll == null) return [];
    return encounter.derenStatus === "dead"
      ? [...A1C_TEXT.swordRoll1]
      : [...A1C_TEXT.swordRollLive];
  }
  return [];
}

export function a1aIntroParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== "a1a") return [];
  if (encounter.branch === "ditch") return [A1A_TEXT.ditchIntro];
  return [A1A_TEXT.woodpileIntro, A1A_TEXT.woodpileFight];
}

export function a1aAftermathParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== "a1a") return [];
  const lines: string[] = [];
  if (encounter.phase === "victory") {
    if (encounter.branch === "ditch" && encounter.derenStatus === "original") {
      lines.push(...A1A_TEXT.ditchHoldAfter);
    }
    if (encounter.branch === "ditch" && encounter.derenStatus === "new_injury") {
      lines.push(A1A_TEXT.ditchWoundAfter);
    }
    if (encounter.branch === "ditch" && encounter.derenStatus === "dead") {
      lines.push(A1A_TEXT.ditchDeathAfter);
    }
    if (encounter.branch === "woodpile") lines.push(A1A_TEXT.woodpileAfter);
    if (encounter.derenStatus === "dead") lines.push(A1A_TEXT.shelterDead);
    else lines.push(A1A_TEXT.shelterLive);
  }
  if (encounter.phase === "defeat") lines.push(A1A_TEXT.defeat);
  return lines;
}

export function hutCareOutcomeParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (encounter?.id !== "a1a" || encounter.phase !== "victory") return [];
  return [
    ...(encounter.clothAid ? [A1A_TEXT.shelterCloth] : []),
    ...(encounter.derenTreated ? [A1A_TEXT.shelterTreated] : []),
  ];
}

export function a1aFollowParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== "a1a") return [];
  const lines = a1aIntroParagraphs(state);
  const deren = a1aDerenConsequence(encounter);
  if (deren) lines.push(deren);
  if (encounter.aftermathRevealed) lines.push(...a1aAftermathParagraphs(state), ...hutCareOutcomeParagraphs(state));
  return lines;
}

export function c1aIntroParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== C1A_SCENE_ID) return [];
  const usedTrap = state.flags.includes("c1a_used_trap");
  const drainLines: string[] = usedTrap
    ? [...C1A_TEXT.trapIntro]
    : [...C1A_TEXT.swordIntro];
  if (
    encounter.branch === "sword" &&
    encounter.guards.g1.hp <= 0 &&
    encounter.guards.g2.hp > 0
  ) {
    drainLines.push(C1A_TEXT.secondGuard);
  }
  return drainLines;
}

/** Escape and decoy text between the drain fight and the forest fight. */
export function c1aBridgeParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== C1A_SCENE_ID) return [];
  if (
    !state.flags.includes("c1a_drain_won") &&
    encounter.branch !== "forest"
  ) {
    return [];
  }
  const lines: string[] = [];
  if (state.flags.includes("c1a_used_trap")) lines.push(C1A_TEXT.trapShout);
  lines.push(...C1A_TEXT.afterDrain, ...C1A_TEXT.forestScene);
  return lines;
}

export function c1aAftermathParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== C1A_SCENE_ID) return [];
  if (encounter.phase === "defeat") {
    return encounter.branch === "forest"
      ? [C1A_TEXT.forestDefeat]
      : [C1A_TEXT.drainDefeat];
  }
  if (encounter.phase !== "victory" || encounter.branch !== "forest") {
    return [];
  }
  return [...C1A_TEXT.afterForest];
}

export function c1aDrainCleared(state: GameState): boolean {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== C1A_SCENE_ID) return false;
  if (state.flags.includes("c1a_drain_won") || encounter.branch === "forest") {
    return true;
  }
  return (
    (encounter.branch === "trap" || encounter.branch === "sword") &&
    encounter.phase === "victory"
  );
}

export function a1bIntroParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== "a1b") return [];
  if (encounter.branch === "trap") {
    return [A1B_TEXT.trap1, A1B_TEXT.trap2, A1B_TEXT.trap3, A1B_TEXT.trap4];
  }
  return [A1B_TEXT.sword1, A1B_TEXT.sword2, A1B_TEXT.sword3];
}

export function a1bAftermathParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== "a1b") return [];
  const lines: string[] = [];
  if (encounter.phase === "victory") {
    lines.push(
      encounter.branch === "trap" ? A1B_TEXT.trapReturn : A1B_TEXT.swordReturn,
    );
    lines.push(A1B_TEXT.afterCall, A1B_TEXT.afterClimb);
    if (encounter.branch === "trap") lines.push(A1B_TEXT.trapWitness);
    lines.push(A1B_TEXT.afterShelter, A1B_TEXT.afterGuide, A1B_TEXT.afterParting);
  }
  if (encounter.phase === "defeat") lines.push(A1A_TEXT.defeat);
  return lines;
}

export function a1bFollowParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== "a1b") return [];
  const lines = a1bIntroParagraphs(state);
  if (encounter.aftermathRevealed) lines.push(...a1bAftermathParagraphs(state));
  return lines;
}

export function a1cIntroParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== "a1c") return [];
  if (encounter.branch === "rasp") return [...A1C_TEXT.raspIntro];
  return [...A1C_TEXT.swordIntro];
}

export function a1cAftermathParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== "a1c") return [];
  if (encounter.phase === "defeat") {
    return [encounter.branch === "rasp" && encounter.guards.g1.hp <= 0
      ? A1C_TEXT.raspOutsideDefeat
      : A1C_TEXT.defeat];
  }
  if (encounter.phase !== "victory") return [];
  if (encounter.branch === "rasp") {
    return encounter.guards.g2.hp <= 0
      ? [...A1C_TEXT.raspBoth]
      : [...A1C_TEXT.raspEarly];
  }
  return encounter.derenStatus === "dead"
    ? [...A1C_TEXT.swordDead]
    : [...A1C_TEXT.swordLive];
}

export function a1cFollowParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== "a1c") return [];
  const lines = a1cIntroParagraphs(state);
  if (encounter.derenRoll != null) {
    lines.push(...preCombatParagraphs(encounter));
  }
  if (encounter.aftermathRevealed) lines.push(...a1cAftermathParagraphs(state));
  return lines;
}

export function encounterIntroParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter) return [];
  if (isBossId(encounter.id) || isShortFightId(encounter.id) || encounter.id === "c1c") return [];
  if (encounter.id === C1A_SCENE_ID) return c1aIntroParagraphs(state);
  if (encounter.id === "a1b") return a1bIntroParagraphs(state);
  if (encounter.id === "a1c") return a1cIntroParagraphs(state);
  return a1aIntroParagraphs(state);
}

export function encounterAftermathLines(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter) return [];
  if (isShortFightId(encounter.id)) return [];
  if (encounter.id === "c1c") return encounter.phase === "defeat" ? [UI.cellarLostLine] : [];
  if (encounter.id === C1A_SCENE_ID) return c1aAftermathParagraphs(state);
  if (encounter.id === "a1b") return a1bAftermathParagraphs(state);
  if (encounter.id === "a1c") return a1cAftermathParagraphs(state);
  return a1aAftermathParagraphs(state);
}

export function encounterFollowParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter) return [];
  const intro = encounterIntroParagraphs(state);
  if (encounter.id === C1A_SCENE_ID) {
    const bridge = c1aBridgeParagraphs(state);
    if (!encounter.aftermathRevealed) return [...intro, ...bridge];
    return [...intro, ...bridge, ...encounterAftermathLines(state)];
  }
  if (!encounter.aftermathRevealed) return intro;
  return [...intro, ...encounterAftermathLines(state)];
}

export function encounterIntroCursor(state: GameState): ReadingCursor | null {
  const encounter = state.encounter;
  if (!encounter) return null;
  const scene = SCENE_BY_ID[encounter.id];
  if (!scene) return null;
  return { sceneId: scene.id, blockId: `p:${scene.paragraphs.length}`, word: 0 };
}

export function cursorAfterPreCombatRoll(state: GameState): ReadingCursor | null {
  const encounter = state.encounter;
  if (!encounter || encounter.derenRoll == null) return null;
  const scene = SCENE_BY_ID[encounter.id];
  if (!scene) return null;
  const intro = encounterIntroParagraphs(state);
  const rollLines = preCombatParagraphs(encounter);
  if (!rollLines.length) return null;
  const index = scene.paragraphs.length + intro.length - rollLines.length;
  return { sceneId: scene.id, blockId: `p:${index}`, word: 0 };
}

export function encounterAftermathCursor(state: GameState): ReadingCursor | null {
  const encounter = state.encounter;
  if (!encounter) return null;
  if (encounter.id === "c1c" && state.visited.includes("c1c_escape")) {
    return { sceneId: "c1c_escape", blockId: "p:0", word: 0 };
  }
  if (encounter.branch === "quiet" && encounter.aftermathRevealed) {
    return cursorAfterPreCombatRoll(state);
  }
  if (encounter.id === C1A_SCENE_ID) {
    if (encounter.branch === "forest" && encounter.aftermathRevealed) {
      return { sceneId: encounter.id, blockId: "encounter:forest", word: 0 };
    }
    // After the drain win, land on the drain marker so the bridge can be read.
    return { sceneId: encounter.id, blockId: "encounter", word: 0 };
  }
  return { sceneId: encounter.id, blockId: "encounter", word: 0 };
}

/**
 * Where to read after a fight ends. A duel at the coffin leaves its own scene, so the page has to
 * follow it: without this the reader stayed on the text from before the fight.
 */
export function cursorAfterCombat(
  before: GameState,
  after: GameState,
): ReadingCursor | null {
  if (isBossId(before.encounter?.id) || isShortFightId(before.encounter?.id)) {
    const entered = after.visited.find((sceneId) => !before.visited.includes(sceneId));
    return entered ? { sceneId: entered, blockId: "p:0", word: 0 } : null;
  }
  const cursor = encounterAftermathCursor(after);
  // One page at a time: the mark of the fight would bring back the text from before it.
  if (!cursor?.blockId.startsWith("encounter")) return cursor;
  const start = encounterAftermathStartIndex(after);
  if (start === null) return cursor;
  const encounter = after.encounter!;
  if (encounter.id !== C1A_SCENE_ID) {
    return encounterAftermathLines(after).length
      ? { ...cursor, blockId: `p:${start}` }
      : cursor;
  }
  const bridge = c1aBridgeParagraphs(after).length;
  if (cursor.blockId === "encounter:forest") {
    return encounterAftermathLines(after).length
      ? { ...cursor, blockId: `p:${start + bridge}` }
      : cursor;
  }
  return bridge || encounter.phase === "defeat" ? { ...cursor, blockId: `p:${start}` } : cursor;
}

export function encounterAftermathStartIndex(state: GameState): number | null {
  const encounter = state.encounter;
  if (!encounter) return null;
  const scene = SCENE_BY_ID[encounter.id];
  if (!scene) return null;
  const intro = encounterIntroParagraphs(state);
  return scene.paragraphs.length + intro.length;
}

export function isHutEncounter(
  encounter: A1aEncounter | null,
): encounter is A1aEncounter {
  return Boolean(
    encounter &&
      (encounter.id === "a1a" || encounter.id === "a1b" || encounter.id === "a1c"),
  );
}

export function isCombatEncounter(
  encounter: A1aEncounter | null,
): encounter is A1aEncounter {
  return Boolean(
    encounter &&
      (encounter.id === "a1a" ||
        encounter.id === "a1b" ||
        encounter.id === "a1c" ||
        encounter.id === "c1c" ||
        isBossId(encounter.id) ||
        isShortFightId(encounter.id) ||
        isC1aEncounterId(encounter.id)),
  );
}

export function hutCareLocked(state: GameState): boolean {
  if (isMillEncounter(state.encounter)) {
    return state.visited.includes("kilns");
  }
  return state.visited.includes("upper_road");
}

export function listHutCareOptions(state: GameState): HutCareId[] {
  const encounter = state.encounter;
  if (!encounter || encounter.phase !== "victory") return [];
  if (isMillEncounter(encounter)) {
    const options: HutCareId[] = [];
    if (state.health < state.maxHealth && qtyOf(state.inventory, "herbal_kit") > 0) {
      options.push("herbal");
    }
    return options;
  }
  if (!isHutEncounter(encounter)) return [];
  if (encounter.id === "a1c" && encounter.derenStatus === "dead") return [];
  const options: HutCareId[] = [];
  const canHealKalian = state.health < state.maxHealth;
  if (canHealKalian && qtyOf(state.inventory, "herbal_kit") > 0) {
    options.push("herbal");
  }
  if (encounter.derenStatus === "new_injury" && !encounter.derenTreated) {
    if (qtyOf(state.inventory, "herbal_kit") > 0) options.push("treat");
    if (!encounter.clothAid) options.push("cloth");
  }
  return options;
}

export function hutCareOffered(state: GameState): HutCareId[] {
  const encounter = state.encounter;
  if (!encounter?.aftermathRevealed) return [];
  if (!isMillEncounter(encounter) && !isHutEncounter(state.encounter)) return [];
  if (encounter.careOffered.length) return encounter.careOffered;
  return listHutCareOptions(state);
}

export function hutCareUsed(state: GameState, id: HutCareId): boolean {
  return Boolean(state.encounter?.careUsed.includes(id));
}

export function hasUsableHutCare(state: GameState): boolean {
  if (hutCareLocked(state)) return false;
  return listHutCareOptions(state).some(
    (id) => !hutCareUsed(state, id),
  );
}

export function showEncounterHealBlock(state: GameState): boolean {
  return hutCareOffered(state).length > 0;
}

export function showEncounterPanel(state: GameState): boolean {
  const encounter = state.encounter;
  if (!isCombatEncounter(encounter)) return false;
  if (!encounter.aftermathRevealed) return true;
  if (isMillEncounter(encounter)) return false;
  if (!isHutEncounter(encounter)) return false;
  return hasUsableHutCare(state);
}
