import { A1A, A1A_TEXT, classifyDerenRoll } from "@/content/a1a";
import { A1B_TEXT } from "@/content/a1b";
import { rollDie } from "./combat";
import { consume, heal, qtyOf } from "./inventory";
import type {
  A1aEncounter,
  A1aGuard,
  A1aGuardId,
  A1aRoundLog,
  GameState,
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

  return { ...state, encounter };
}

export function rollA1aDeren(state: GameState, random = Math.random): GameState {
  const encounter = state.encounter;
  if (!encounter || encounter.id !== "a1a" || encounter.branch !== "ditch") {
    return state;
  }
  if (encounter.derenRoll != null || encounter.combatStarted) return state;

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

export function beginA1aCombat(state: GameState): GameState {
  const encounter = state.encounter;
  if (!encounter || encounter.combatStarted) return state;
  if (encounter.branch === "ditch" && encounter.derenRoll == null) return state;
  return {
    ...state,
    encounter: { ...encounter, combatStarted: true },
  };
}

export function needsDerenCheck(encounter: A1aEncounter): boolean {
  return (
    encounter.id === "a1a" &&
    encounter.branch === "ditch" &&
    !encounter.combatStarted
  );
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

  return { ...state, encounter, flags };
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
  return {
    ...state,
    encounter: { ...encounter, aftermathRevealed: true },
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

function livingActive(encounter: A1aEncounter): A1aGuardId[] {
  return GUARD_IDS.filter((id) => {
    const guard = encounter.guards[id];
    return guard.active && guard.hp > 0;
  });
}

function activateRound(encounter: A1aEncounter, round: number): A1aEncounter {
  const guards = { ...encounter.guards };
  for (const id of GUARD_IDS) {
    const guard = guards[id];
    if (
      guard.hp > 0 &&
      !outOfFight(guard) &&
      !guard.active &&
      guard.joinsAtRound === round
    ) {
      guards[id] = { ...guard, active: true };
    }
  }
  return { ...encounter, guards, round, selectedTarget: null };
}

function isVictory(encounter: A1aEncounter): boolean {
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
  const targetId = encounter.selectedTarget;
  if (!targetId) return state;
  const target = encounter.guards[targetId];
  if (!target?.active || target.hp <= 0) return state;

  const active = livingActive(encounter);
  const kalianDie = rollDie(random);
  const kalianTotal = kalianDie + state.combatSkill;
  const participants: A1aRoundLog["participants"] = [
    {
      id: "kalian",
      die: kalianDie,
      skill: state.combatSkill,
      total: kalianTotal,
    },
  ];

  const hits: A1aRoundLog["hits"] = [];
  let damageToKalian = 0;
  const damageToGuards: Partial<Record<A1aGuardId, number>> = {};

  for (const id of active) {
    const die = rollDie(random);
    const total = die + A1A.guardSkill;
    participants.push({
      id,
      die,
      skill: A1A.guardSkill,
      total,
    });
    if (id === targetId && kalianTotal > total) {
      damageToGuards[id] = A1A.kalianDamage;
      hits.push({ from: "kalian", to: id, amount: A1A.kalianDamage });
    }
    if (total > kalianTotal) {
      damageToKalian += A1A.guardDamage;
      hits.push({ from: id, to: "kalian", amount: A1A.guardDamage });
    }
  }

  const guards = { ...encounter.guards };
  for (const id of GUARD_IDS) {
    const extra = damageToGuards[id] ?? 0;
    if (!extra) continue;
    const nextHp = Math.max(0, guards[id].hp - extra);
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

export function healA1a(
  state: GameState,
  itemId: "herbal_kit" | "trail_food",
  target: "kalian" | "deren",
): GameState {
  const encounter = state.encounter;
  if (!encounter || encounter.phase !== "victory") return state;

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
      encounter: { ...encounter, derenTreated: true },
    };
  }

  if (state.health >= state.maxHealth) return state;
  if (itemId === "trail_food" && state.foodUsedThisTravel) return state;
  if (qtyOf(state.inventory, itemId) < 1) return state;
  const used = consume(state.inventory, itemId);
  if (!used.ok) return state;
  const amount = itemId === "herbal_kit" ? A1A.herbalHeal : A1A.foodHeal;
  return {
    ...state,
    inventory: used.inventory,
    health: heal(state.health, amount, state.maxHealth),
    foodUsedThisTravel:
      itemId === "trail_food" ? true : state.foodUsedThisTravel,
  };
}

export function aidDerenWithCloth(state: GameState): GameState {
  const encounter = state.encounter;
  if (!encounter || encounter.phase !== "victory") return state;
  if (encounter.derenStatus !== "new_injury" || encounter.derenTreated) {
    return state;
  }
  if (encounter.clothAid) return state;
  return {
    ...state,
    encounter: { ...encounter, clothAid: true },
  };
}

export function a1aDerenConsequence(encounter: A1aEncounter): string | null {
  if (encounter.id !== "a1a" || encounter.branch !== "ditch") return null;
  if (encounter.derenStatus === "original") return A1A_TEXT.ditchHold;
  if (encounter.derenStatus === "new_injury") return A1A_TEXT.ditchWound;
  return A1A_TEXT.ditchDeath;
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
      lines.push(A1A_TEXT.ditchHoldAfter);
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

export function encounterFollowParagraphs(state: GameState): string[] {
  const encounter = state.encounter;
  if (!encounter) return [];
  const intro =
    encounter.id === "a1b"
      ? a1bIntroParagraphs(state)
      : a1aIntroParagraphs(state);
  if (!encounter.aftermathRevealed) return intro;
  const after =
    encounter.id === "a1b"
      ? a1bAftermathParagraphs(state)
      : a1aAftermathParagraphs(state);
  return [...intro, ...after];
}
