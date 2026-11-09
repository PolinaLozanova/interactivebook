import { A1A, A1A_TEXT, classifyDerenRoll } from "@/content/a1a";
import { A1B_TEXT } from "@/content/a1b";
import { A1C_TEXT, classifyA1cSwordRoll } from "@/content/a1c";
import { SCENE_BY_ID } from "@/content/scenes";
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

function outOfFight(guard: A1aGuard): boolean {
  return guard.held || guard.trapped;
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
          g2: makeGuard(3, false, false),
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
  return {
    ...state,
    encounter: syncEncounterTarget({ ...encounter, combatStarted: true }),
  };
}

export function needsPreCombatRoll(encounter: A1aEncounter): boolean {
  return (
    (encounter.id === "a1a" && encounter.branch === "ditch") ||
    (encounter.id === "a1c" && encounter.branch === "sword")
  );
}

export function needsDerenCheck(encounter: A1aEncounter): boolean {
  return needsPreCombatRoll(encounter) && !encounter.combatStarted;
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
  return {
    ...state,
    encounter: activateRound(encounter, encounter.round + 1),
  };
}

export function revealEncounterAftermath(state: GameState): GameState {
  const encounter = state.encounter;
  if (!encounter) return state;
  if (encounter.phase !== "victory" && encounter.phase !== "defeat") {
    return state;
  }
  if (encounter.aftermathRevealed) return state;
  const revealed = {
    ...state,
    encounter: { ...encounter, aftermathRevealed: true },
  };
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

function isRaspEarlyWin(encounter: A1aEncounter): boolean {
  return (
    encounter.id === "a1c" &&
    encounter.branch === "rasp" &&
    encounter.round < 3 &&
    encounter.guards.g1.hp <= 0 &&
    !encounter.guards.g2.active
  );
}

function isVictory(encounter: A1aEncounter): boolean {
  if (isRaspEarlyWin(encounter)) return true;
  return (
    livingActive(encounter).length === 0 &&
    !scheduledReinforcement(encounter, encounter.round)
  );
}

export function resolveA1aRound(
  state: GameState,
  random = Math.random,
): GameState {
  const encounter = state.encounter;
  if (!encounter || encounter.phase !== "combat" || !encounter.combatStarted) {
    return state;
  }
  if (encounter.lastResolvedRound === encounter.round) return state;
  const ready = syncEncounterTarget(encounter);
  const targetId = ready.selectedTarget;
  if (!targetId) return state;
  const target = ready.guards[targetId];
  if (!target?.active || target.hp <= 0) return state;

  const active = livingActive(ready);
  const resolved = resolveEncounterRound({
    attacker: {
      id: "kalian",
      skill: state.combatSkill,
      damage: A1A.kalianDamage,
    },
    targetId,
    enemies: active.map((id) => ({
      id,
      skill: A1A.guardSkill,
      damage: A1A.guardDamage,
    })),
    random,
  });
  const participants = resolved.participants as A1aRoundLog["participants"];
  const hits = resolved.hits as A1aRoundLog["hits"];
  const damageToKalian = damageTaken(hits, "kalian");

  const guards = { ...encounter.guards };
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

  const health = Math.max(0, state.health - damageToKalian);
  const lastRound: A1aRoundLog = {
    round: encounter.round,
    targetId,
    participants,
    hits,
    kalianHp: { before: state.health, after: health },
    guardHp: {
      g1: { before: encounter.guards.g1.hp, after: guards.g1.hp },
      g2: { before: encounter.guards.g2.hp, after: guards.g2.hp },
    },
  };

  let nextEncounter: A1aEncounter = {
    ...encounter,
    guards,
    lastRound,
    rounds: [...(encounter.rounds ?? []), lastRound],
    lastResolvedRound: encounter.round,
    selectedTarget: null,
  };

  if (health <= 0) {
    nextEncounter = { ...nextEncounter, phase: "defeat" };
    return { ...state, health: 0, encounter: nextEncounter };
  }

  if (isVictory(nextEncounter)) {
    nextEncounter = { ...nextEncounter, phase: "victory" };
    return { ...state, health, encounter: nextEncounter };
  }

  return { ...state, health, encounter: nextEncounter };
}

function withCareUsed(encounter: A1aEncounter, id: HutCareId): A1aEncounter {
  if (encounter.careUsed.includes(id)) return encounter;
  return { ...encounter, careUsed: [...encounter.careUsed, id] };
}

export function healA1a(
  state: GameState,
  itemId: "herbal_kit" | "trail_food",
  target: "kalian" | "deren",
): GameState {
  const encounter = state.encounter;
  if (!encounter || encounter.phase !== "victory") return state;
  if (hutCareLocked(state)) return state;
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
  if (itemId === "trail_food" && state.foodUsedThisTravel) return state;
  if (qtyOf(state.inventory, itemId) < 1) return state;
  const used = consume(state.inventory, itemId);
  if (!used.ok) return state;
  const amount = itemId === "herbal_kit" ? A1A.herbalHeal : A1A.foodHeal;
  const careId: HutCareId = itemId === "herbal_kit" ? "herbal" : "food";
  return {
    ...state,
    inventory: used.inventory,
    health: heal(state.health, amount, state.maxHealth),
    foodUsedThisTravel:
      itemId === "trail_food" ? true : state.foodUsedThisTravel,
    encounter: withCareUsed(encounter, careId),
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
    if (encounter.derenTreated) lines.push(A1A_TEXT.shelterTreated);
    if (encounter.clothAid) lines.push(A1A_TEXT.shelterCloth);
  }
  if (encounter.phase === "defeat") lines.push(A1A_TEXT.defeat);
  return lines;
}

export function a1aFollowParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== "a1a") return [];
  const lines = a1aIntroParagraphs(state);
  const deren = a1aDerenConsequence(encounter);
  if (deren) lines.push(deren);
  if (encounter.aftermathRevealed) lines.push(...a1aAftermathParagraphs(state));
  return lines;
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
    lines.push(A1B_TEXT.afterShelter, A1B_TEXT.afterGuide);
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
  if (encounter.phase === "defeat") return [A1C_TEXT.defeat];
  if (encounter.phase !== "victory") return [];
  if (encounter.branch === "rasp") {
    return encounter.round < 3
      ? [...A1C_TEXT.raspEarly]
      : [...A1C_TEXT.raspBoth];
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
  if (encounter.id === "a1b") return a1bIntroParagraphs(state);
  if (encounter.id === "a1c") return a1cIntroParagraphs(state);
  return a1aIntroParagraphs(state);
}

export function encounterAftermathLines(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter) return [];
  if (encounter.id === "a1b") return a1bAftermathParagraphs(state);
  if (encounter.id === "a1c") return a1cAftermathParagraphs(state);
  return a1aAftermathParagraphs(state);
}

export function encounterFollowParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter) return [];
  const intro = encounterIntroParagraphs(state);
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

export function encounterAftermathCursor(state: GameState): ReadingCursor | null {
  const encounter = state.encounter;
  if (!encounter) return null;
  return { sceneId: encounter.id, blockId: "encounter", word: 0 };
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

export function hutCareLocked(state: GameState): boolean {
  return state.visited.includes("upper_road");
}

export function listHutCareOptions(state: GameState): HutCareId[] {
  const encounter = state.encounter;
  if (!isHutEncounter(encounter) || encounter.phase !== "victory") return [];
  if (encounter.id === "a1c" && encounter.derenStatus === "dead") return [];
  const options: HutCareId[] = [];
  const canHealKalian = state.health < state.maxHealth;
  if (canHealKalian && qtyOf(state.inventory, "herbal_kit") > 0) {
    options.push("herbal");
  }
  if (
    canHealKalian &&
    qtyOf(state.inventory, "trail_food") > 0 &&
    !state.foodUsedThisTravel
  ) {
    options.push("food");
  }
  if (encounter.derenStatus === "new_injury" && !encounter.derenTreated) {
    if (qtyOf(state.inventory, "herbal_kit") > 0) options.push("treat");
    if (!encounter.clothAid) options.push("cloth");
  }
  return options;
}

export function hutCareOffered(state: GameState): HutCareId[] {
  const encounter = state.encounter;
  if (!isHutEncounter(encounter) || !encounter.aftermathRevealed) return [];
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
  if (!isHutEncounter(encounter)) return false;
  if (!encounter.aftermathRevealed) return true;
  return hasUsableHutCare(state);
}
