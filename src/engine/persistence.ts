import { isShortFightId } from "@/content/shortFights";
import { CONTENT_VERSION, SCENE_BY_ID } from "@/content/scenes";
import { CATALOG_BY_ID, QUEST_BY_ID } from "@/content/items";
import { BALANCE } from "@/content/balance";
import { occupiedSlots } from "./inventory";
import { confiscateGear } from "./effects";
import { createInitialState } from "./state";
import { START_SCENE } from "./state";
import { syncEncounterTarget } from "./encounter";
import { CAST_KEYS, type CastKey } from "@/content/cast";
import { defaultCursor } from "./reading";
import {
  COMPATIBLE_SAVE_VERSIONS,
  SAVE_VERSION,
  type A1aEncounter,
  type A1aGuard,
  type A1aGuardId,
  type A1aRoundLog,
  type FontScale,
  type GameState,
  type HpSnapshot,
  type HutCareId,
  type Presentation,
  type SaveFile,
} from "./types";

export const SAVE_KEY = "book_progress";
const LEGACY_SAVE_KEY = "interactivebook.save.v1";

function isCastKey(value: string): value is CastKey {
  return (CAST_KEYS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

const HUT_CARE_IDS: HutCareId[] = ["herbal", "food", "treat", "cloth"];

function parseCareIds(value: unknown): HutCareId[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is HutCareId =>
    HUT_CARE_IDS.includes(item as HutCareId),
  );
}

export function validateState(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const sceneId = value.sceneId;
  if (typeof sceneId !== "string" || !SCENE_BY_ID[sceneId]) return null;
  const selectedRoute = value.selectedRoute;
  if (
    selectedRoute !== null &&
    selectedRoute !== "a" &&
    selectedRoute !== "b" &&
    selectedRoute !== "c"
  ) {
    return null;
  }
  if (!isStringArray(value.visited) || !isStringArray(value.appliedEnter) ||
      !value.visited.every((id) => SCENE_BY_ID[id]) ||
      !value.appliedEnter.every((id) => SCENE_BY_ID[id])) {
    return null;
  }
  if (!isStringArray(value.questItems) || !isStringArray(value.flags)) {
    return null;
  }
  if (!value.questItems.every((id) => QUEST_BY_ID[id])) return null;
  if (!isRecord(value.inventory) || !isRecord(value.draftLoadout)) return null;
  const inventory: Record<string, number> = {};
  for (const [id, qty] of Object.entries(value.inventory)) {
    if (!CATALOG_BY_ID[id] || typeof qty !== "number" || qty < 0 || !Number.isInteger(qty)) {
      return null;
    }
    inventory[id] = qty;
  }
  const confiscatedInventory: Record<string, number> = {};
  if (value.confiscatedInventory !== undefined) {
    if (!isRecord(value.confiscatedInventory)) return null;
    for (const [id, qty] of Object.entries(value.confiscatedInventory)) {
      if (!CATALOG_BY_ID[id] || typeof qty !== "number" || qty < 0 || !Number.isInteger(qty)) {
        return null;
      }
      confiscatedInventory[id] = qty;
    }
  }
  const draftLoadout: Record<string, number> = {};
  for (const [id, qty] of Object.entries(value.draftLoadout)) {
    if (!CATALOG_BY_ID[id] || typeof qty !== "number" || qty < 0 || !Number.isInteger(qty)) {
      return null;
    }
    draftLoadout[id] = qty;
  }
  if (occupiedSlots(inventory) > BALANCE.backpackSlots) return null;
  if (typeof value.health !== "number" || typeof value.maxHealth !== "number") {
    return null;
  }
  if (!Array.isArray(value.decisions)) return null;

  const base = createInitialState();
  const visited = value.visited;
  const appliedEnter = value.appliedEnter;
  let questItems = value.questItems;
  // Clasp is earned mid-prologue; older saves / later scenes should keep it.
  if (
    !questItems.includes("brenor_clasp") &&
    (selectedRoute != null ||
      visited.some((id) => id !== "prologue" && id !== "prologue_equipment"))
  ) {
    questItems = [...questItems, "brenor_clasp"];
  }
  return {
    ...base,
    sceneId,
    selectedRoute,
    visited,
    appliedEnter,
    decisions: value.decisions.filter(
      (item): item is { sceneId: string; choiceId: string } =>
        isRecord(item) &&
        typeof item.sceneId === "string" &&
        typeof item.choiceId === "string",
    ),
    health: value.health,
    maxHealth: value.maxHealth,
    combatSkill: Number(value.combatSkill) || base.combatSkill,
    willpower: Number(value.willpower) || base.willpower,
    corruption: Number(value.corruption) || 0,
    maxCorruption: Number(value.maxCorruption) || base.maxCorruption,
    inventory,
    confiscatedInventory,
    draftLoadout,
    equipmentConfirmed: Boolean(value.equipmentConfirmed),
    questItems,
    confiscatedQuestItems: isStringArray(value.confiscatedQuestItems)
      ? value.confiscatedQuestItems.filter((id) => QUEST_BY_ID[id])
      : [],
    flags: value.flags,
    met: Array.isArray(value.met)
      ? value.met.filter((item): item is string => typeof item === "string" && isCastKey(item))
      : [],
    finaleNoted: value.finaleNoted === true,
    foodUsedThisTravel: Boolean(value.foodUsedThisTravel),
    unwrittenChoice:
      isRecord(value.unwrittenChoice) &&
      typeof value.unwrittenChoice.id === "string" &&
      typeof value.unwrittenChoice.label === "string"
        ? {
            id: value.unwrittenChoice.id,
            label: value.unwrittenChoice.label,
          }
        : null,
    pendingGain: parsePendingGain(value.pendingGain),
    encounter: parseEncounter(value.encounter),
    ...(typeof value.edrianHp === "number" && Number.isInteger(value.edrianHp) && value.edrianHp > 0
      ? { edrianHp: value.edrianHp }
      : {}),
    ...(Array.isArray(value.pastEncounters)
      ? {
          pastEncounters: value.pastEncounters
            .map(parseEncounter)
            .filter((encounter): encounter is A1aEncounter =>
              encounter !== null && encounter.aftermathRevealed && visited.includes(encounter.id),
            ),
        }
      : {}),
  };
}

function parsePendingGain(value: unknown): GameState["pendingGain"] {
  if (!isRecord(value)) return null;
  if (typeof value.itemId !== "string" || !CATALOG_BY_ID[value.itemId]) return null;
  if (typeof value.qty !== "number" || !Number.isInteger(value.qty) || value.qty < 1) return null;
  if (typeof value.acceptTo !== "string" || !SCENE_BY_ID[value.acceptTo]) return null;
  if (typeof value.declineTo !== "string" || !SCENE_BY_ID[value.declineTo]) return null;
  return {
    itemId: value.itemId,
    qty: value.qty,
    acceptTo: value.acceptTo,
    declineTo: value.declineTo,
  };
}

function parseGuard(value: unknown): A1aGuard | null {
  if (!isRecord(value) || typeof value.hp !== "number") return null;
  return {
    hp: Math.max(0, Math.floor(value.hp)),
    active: Boolean(value.active),
    held: Boolean(value.held),
    trapped: Boolean(value.trapped),
    joinsAtRound:
      typeof value.joinsAtRound === "number" ? value.joinsAtRound : null,
  };
}

const ENCOUNTER_IDS = [
  "a1a",
  "a1b",
  "a1c",
  "c1a",
  "c1c",
  "prologue_spar",
  "prologue_apron_fight",
  "kilns_guard_fight",
  "boat_found_fight",
  "a3b_fight",
  "b1a_fight",
  "c3a_fight",
  "edrian",
  "rite_edrian",
  "vael",
] as const;
const ENCOUNTER_BRANCHES = [
  "woodpile",
  "trap",
  "sword",
  "ditch",
  "rasp",
  "hold",
  "flee",
  "quiet",
  "forest",
  "ambush",
] as const;

function parseEncounter(value: unknown): A1aEncounter | null {
  if (
    !isRecord(value) ||
    !ENCOUNTER_IDS.includes(value.id as (typeof ENCOUNTER_IDS)[number])
  ) {
    return null;
  }
  const id = value.id as (typeof ENCOUNTER_IDS)[number];
  const branch =
    ENCOUNTER_BRANCHES.includes(value.branch as (typeof ENCOUNTER_BRANCHES)[number])
      ? (value.branch as (typeof ENCOUNTER_BRANCHES)[number])
      : id === "a1b"
        ? "sword"
        : id === "a1c"
          ? "rasp"
          : isShortFightId(id) || id === "edrian" || id === "rite_edrian" || id === "vael"
                ? "sword"
                : "ditch";
  const derenStatus =
    value.derenStatus === "dead" || value.derenStatus === "new_injury"
      ? value.derenStatus
      : "original";
  const phase =
    value.phase === "victory" || value.phase === "defeat" ? value.phase : "combat";
  const selectedTarget: A1aGuardId | null =
    value.selectedTarget === "g1" || value.selectedTarget === "g2"
      ? value.selectedTarget
      : null;
  const g1 = parseGuard(isRecord(value.guards) ? value.guards.g1 : null);
  const g2 = parseGuard(isRecord(value.guards) ? value.guards.g2 : null);
  if (!g1 || !g2) return null;
  const lastRound = parseRoundLog(value.lastRound);
  const rounds = Array.isArray(value.rounds)
    ? value.rounds
        .map(parseRoundLog)
        .filter((entry): entry is A1aRoundLog => entry !== null)
    : lastRound
      ? [lastRound]
      : [];
  return syncEncounterTarget({
    id,
    branch,
    derenRoll:
      typeof value.derenRoll === "number" ? value.derenRoll : undefined,
    derenStatus,
    derenTreated: Boolean(value.derenTreated),
    clothAid: Boolean(value.clothAid),
    careOffered: parseCareIds(value.careOffered),
    careUsed: parseCareIds(value.careUsed),
    combatStarted:
      typeof value.combatStarted === "boolean"
        ? value.combatStarted
        : (branch !== "ditch" &&
            !(id === "a1c" && branch === "sword")) ||
          typeof value.derenRoll === "number",
    round: typeof value.round === "number" ? value.round : 1,
    phase,
    selectedTarget,
    lastResolvedRound:
      typeof value.lastResolvedRound === "number" ? value.lastResolvedRound : 0,
    lastRound,
    rounds,
    aftermathRevealed: Boolean(value.aftermathRevealed),
    guards: { g1, g2 },
    ...(id === "edrian" || id === "rite_edrian" || id === "vael"
      ? {
          ...(value.bossKind === "edrian" ||
          value.bossKind === "vael_man" ||
          value.bossKind === "vael_spirit"
            ? { bossKind: value.bossKind as "edrian" | "vael_man" | "vael_spirit" }
            : {}),
          bossAtRite: value.bossAtRite === true,
          bossNamed: value.bossNamed === true,
          ...(typeof value.bossMaxHp === "number" ? { bossMaxHp: value.bossMaxHp } : {}),
          ...(typeof value.bossSealHits === "number" ? { bossSealHits: value.bossSealHits } : {}),
          bossEnraged: value.bossEnraged === true,
          bossMirrorUsed: value.bossMirrorUsed === true,
          bossRecordUsed: value.bossRecordUsed === true,
          bossFireUsed: value.bossFireUsed === true,
        }
      : {}),
  });
}

function parseHp(value: unknown, fallback = 0): HpSnapshot {
  if (isRecord(value)) {
    return {
      before: Number(value.before) || fallback,
      after: Number(value.after) || fallback,
    };
  }
  return { before: fallback, after: fallback };
}

function parseRoundLog(value: unknown): A1aRoundLog | null {
  if (!isRecord(value)) return null;
  const actorId = (id: unknown): "kalian" | A1aGuardId =>
    id === "g1" || id === "g2" || id === "kalian" ? id : "kalian";
  return {
    round: Number(value.round) || 0,
    targetId: value.targetId === "g2" ? "g2" : "g1",
    participants: Array.isArray(value.participants)
      ? value.participants.filter(isRecord).map((entry) => ({
          id: actorId(entry.id),
          die: Number(entry.die) || 0,
          skill: Number(entry.skill) || 0,
          total: Number(entry.total) || 0,
        }))
      : [],
    hits: Array.isArray(value.hits)
      ? value.hits.filter(isRecord).map((entry) => ({
          from: actorId(entry.from),
          to: actorId(entry.to),
          amount: Number(entry.amount) || 0,
        }))
      : [],
    kalianHp: parseHp(value.kalianHp),
    guardHp: {
      g1: parseHp(isRecord(value.guardHp) ? value.guardHp.g1 : null),
      g2: parseHp(isRecord(value.guardHp) ? value.guardHp.g2 : null),
    },
  };
}

const RETIRED_A2_SCENES = ["a2a", "a2b", "a2c", "a2_withdraw", "a2_track"];
const RETIRED_A2_FLAGS = [
  "brenor_climbed_alone",
  "deren_named",
  "deren_prisoner",
  "deren_rescued",
  "deren_departed",
  "rear_door_hint",
];

/** Saves made inside the old A2 forks go back to the A2 choice. */
function rewindRetiredA2(saved: Record<string, unknown>): Record<string, unknown> {
  const visited = isStringArray(saved.visited) ? saved.visited : [];
  const questItems = isStringArray(saved.questItems)
    ? saved.questItems.filter((id) => id !== "sealed_note")
    : saved.questItems;
  if (!visited.includes("a2") || !visited.some((id) => RETIRED_A2_SCENES.includes(id))) {
    return { ...saved, questItems };
  }
  const keep = visited.slice(0, visited.indexOf("a2") + 1);
  const decisions = Array.isArray(saved.decisions)
    ? saved.decisions.filter(
        (item) => isRecord(item) && typeof item.sceneId === "string" &&
          keep.includes(item.sceneId) && item.sceneId !== "a2",
      )
    : saved.decisions;
  const encounterId = (value: unknown) => (isRecord(value) ? value.id : undefined);
  return {
    ...saved,
    sceneId: "a2",
    visited: keep,
    appliedEnter: isStringArray(saved.appliedEnter)
      ? saved.appliedEnter.filter((id) => keep.includes(id))
      : saved.appliedEnter,
    decisions,
    questItems,
    flags: isStringArray(saved.flags)
      ? saved.flags.filter((flag) => !RETIRED_A2_FLAGS.includes(flag))
      : saved.flags,
    encounter: null,
    pastEncounters: Array.isArray(saved.pastEncounters)
      ? saved.pastEncounters.filter((item) => keep.includes(String(encounterId(item))))
      : saved.pastEncounters,
    unwrittenChoice: null,
  };
}

export function defaultPresentation(sceneId = START_SCENE): Presentation {
  return { cursor: defaultCursor(sceneId), fontScale: 100 };
}

function validatePresentation(
  value: unknown,
  fallbackScene: string,
): Presentation {
  const fallback = defaultPresentation(fallbackScene);
  if (!isRecord(value)) return fallback;
  const cursor = isRecord(value.cursor) ? value.cursor : null;
  const sceneId =
    cursor && typeof cursor.sceneId === "string" && SCENE_BY_ID[cursor.sceneId]
      ? cursor.sceneId
      : fallbackScene;
  const blockId =
    cursor && typeof cursor.blockId === "string" ? cursor.blockId : "start";
  const word =
    cursor && typeof cursor.word === "number" && cursor.word >= 0
      ? Math.floor(cursor.word)
      : 0;
  const fontScale: FontScale =
    value.fontScale === 90 || value.fontScale === 118 ? value.fontScale : 100;
  if (blockId === "heading") {
    return { cursor: defaultCursor(sceneId), fontScale };
  }
  return { cursor: { sceneId, blockId, word }, fontScale };
}

export function serialize(
  state: GameState,
  presentation: Presentation = defaultPresentation(state.sceneId),
): SaveFile {
  return {
    version: SAVE_VERSION,
    contentVersion: CONTENT_VERSION,
    savedAt: new Date().toISOString(),
    state,
    presentation,
  };
}

export function readSave(raw: string | null): GameState | null {
  return parseSave(raw)?.state ?? null;
}

export function parseSave(
  raw: string | null,
): { state: GameState; presentation: Presentation } | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    if (
      typeof parsed.version !== "number" ||
      !(COMPATIBLE_SAVE_VERSIONS as readonly number[]).includes(parsed.version)
    ) {
      return null;
    }
    const rawState = parsed.state;
    // Both Deren updates are additive. These editions' scene and cursor
    // positions must not trigger older route migrations.
    const sameRouteEdition = parsed.contentVersion === CONTENT_VERSION ||
      parsed.contentVersion === "2026-12-31-apron" ||
      parsed.contentVersion === "2026-12-30-prologue-clasp" ||
      parsed.contentVersion === "2026-12-28-echoes-1" ||
      parsed.contentVersion === "2026-12-28-readers-5" ||
      parsed.contentVersion === "2026-12-28-routes-1" ||
      parsed.contentVersion === "2026-12-28-night-1" ||
      parsed.contentVersion === "2026-12-28-edran-1" ||
      parsed.contentVersion === "2026-12-28-endings-1" ||
      parsed.contentVersion === "2026-12-28-rite-stop-2" ||
      parsed.contentVersion === "2026-12-28-rite-stop-1" ||
      parsed.contentVersion === "2026-12-27-reader-pass-1" ||
      parsed.contentVersion === "2026-12-27-clarity-3" ||
      parsed.contentVersion === "2026-12-27-clarity-2" ||
      parsed.contentVersion === "2026-12-27-clarity-1" ||
      parsed.contentVersion === "2026-12-27-literary-edit-3" ||
      parsed.contentVersion === "2026-12-19-deren-echo" ||
      parsed.contentVersion === "2026-12-19-deren-camp" ||
      parsed.contentVersion === "2026-12-18-route-review";
    const rewoundA2 = isRecord(rawState) && isStringArray(rawState.visited) &&
      rawState.visited.includes("a2") && rawState.visited.some((id) => RETIRED_A2_SCENES.includes(id));
    const saved = isRecord(rawState) ? rewindRetiredA2(rawState) : rawState;
    let legacyV3Exit: { oldId: string; newId: string } | undefined;
    if (isRecord(saved) && isStringArray(saved.visited)) {
      if (!sameRouteEdition &&
          saved.visited.includes("c3b") && !saved.visited.includes("c3b_armory")) {
        legacyV3Exit = { oldId: "c3b", newId: "c3a_wait" };
      } else if (saved.visited.includes("c3a") && saved.visited.includes("kilns") &&
          !saved.visited.includes("c3a_follow")) {
        legacyV3Exit = { oldId: "c3a", newId: "c3a_follow" };
      }
    }
    const savedSceneId = isRecord(saved) ? saved.sceneId : undefined;
    let state = validateState(legacyV3Exit && isRecord(saved) && savedSceneId === legacyV3Exit.oldId
      ? { ...saved, sceneId: legacyV3Exit.newId }
      : saved);
    if (!state) return null;
    if (legacyV3Exit) {
      const { oldId, newId } = legacyV3Exit;
      state.visited = state.visited.flatMap((id) => id === oldId ? ["c3a", newId] : [id]);
      state.decisions = state.decisions.flatMap((decision) =>
        decision.sceneId === "c3" && decision.choiceId === oldId
          ? [{ sceneId: "c3", choiceId: "c3a" }, { sceneId: "c3a", choiceId: newId }]
          : [decision]);
    }
    if (state.sceneId === "c2c_cell" && !state.appliedEnter.includes("c2c_cell")) {
      state = {
        ...confiscateGear(state),
        appliedEnter: [...state.appliedEnter, "c2c_cell"],
      };
    }
    const presentation = validatePresentation(parsed.presentation, state.sceneId);
    if (rewoundA2) presentation.cursor = { sceneId: "a2", blockId: "choices", word: 0 };
    if (legacyV3Exit && isRecord(parsed.presentation) && isRecord(parsed.presentation.cursor) &&
        parsed.presentation.cursor.sceneId === legacyV3Exit.oldId) {
      presentation.cursor = { ...presentation.cursor, sceneId: legacyV3Exit.newId };
    }
    if (!sameRouteEdition &&
        parsed.contentVersion !== "2026-12-17-combat-intros" &&
        parsed.contentVersion !== "2026-12-17-edran-duel" &&
        parsed.contentVersion !== "2026-12-17-rite-names" &&
        parsed.contentVersion !== "2026-12-17-order" &&
        parsed.contentVersion !== "2026-12-17-brenor-rite" &&
        parsed.contentVersion !== "2026-12-17-brenor-road" &&
        parsed.contentVersion !== "2026-12-17-reader-engagement" &&
        parsed.contentVersion !== "2026-12-15-ramp-prose" &&
        parsed.contentVersion !== "2026-12-15-cell-escape" &&
        parsed.contentVersion !== "2026-12-09-kalian-voice" &&
        parsed.contentVersion !== "2026-12-08-balance" &&
        parsed.contentVersion !== "2026-12-08-revelations" &&
        parsed.contentVersion !== "2026-12-08-boss" &&
        parsed.contentVersion !== "2026-12-08-choices" &&
        parsed.contentVersion !== "2026-12-08-stance" &&
        parsed.contentVersion !== "2026-12-08-final" &&
        parsed.contentVersion !== "2026-12-08-edge" &&
        parsed.contentVersion !== "2026-12-08-finds" &&
        parsed.contentVersion !== "2026-12-08-play" &&
        parsed.contentVersion !== "2026-12-08-finale" &&
        parsed.contentVersion !== "2026-12-04-b3" &&
        parsed.contentVersion !== "2026-12-03-b-names" &&
        parsed.contentVersion !== "2026-12-03-b-polish" &&
        parsed.contentVersion !== "2026-12-03-b-align" &&
        parsed.contentVersion !== "2026-12-03-sevar" &&
        parsed.contentVersion !== "2026-12-02-ilina" &&
        parsed.contentVersion !== "2026-11-30-a2-slit" &&
        parsed.contentVersion !== "2026-11-25-shared-cell" &&
        parsed.contentVersion !== "2026-11-23-seal-sketch" &&
        parsed.contentVersion !== "2026-11-24-healer" &&
        parsed.contentVersion !== "2026-11-25-coffin" &&
        parsed.contentVersion !== "2026-11-25-coffin-cell" &&
        parsed.contentVersion !== "2026-11-25-kiln-cell") {
      const { cursor } = presentation;
      const hadTowerPrisonerRevision = parsed.contentVersion === "2026-11-22-tower-prisoner";
      const hadArrivalRevisions = hadTowerPrisonerRevision ||
        parsed.contentVersion === "2026-11-22-route-arrivals";
      if (cursor.sceneId === "prologue" &&
          !hadArrivalRevisions &&
          parsed.contentVersion !== "2026-11-22-common-prologue-timing") {
        presentation.cursor = defaultCursor("prologue");
      }
      const paragraph = /^p:(\d+)$/.exec(cursor.blockId)?.[1];
      const index = Number(paragraph ?? -1);
      if (!hadArrivalRevisions && /^[abc]_arrival$/.test(cursor.sceneId) && index >= 0) {
        const inserted = cursor.sceneId === "c_arrival" && index > 0 ? 2 : 1;
        presentation.cursor = { ...cursor, blockId: `p:${index + inserted}` };
      }
      if (!hadTowerPrisonerRevision && cursor.sceneId === "c1" && index >= 32) {
        presentation.cursor = index === 32
          ? { ...cursor, word: 0 }
          : { ...cursor, blockId: `p:${index - 1}` };
      }
    }
    if (!sameRouteEdition) {
      const { cursor } = presentation;
      if ((cursor.sceneId === "a3b_kilns") &&
          (cursor.blockId === "choices" || Number(/^p:(\d+)$/.exec(cursor.blockId)?.[1]) >= 3)) {
        presentation.cursor = { ...cursor, blockId: "p:3", word: 0 };
      }
    }
    const { state: read, presentation: page } = withClaspAtTheGate(state, presentation);
    const { state: later, presentation: at } = withTheApron(read, page);
    return withTheGuardPassed(later, at);
  } catch {
    return null;
  }
}

export function storageStatus(): "none" | "ready" | "stale" {
  try {
    const raw = readProgressRaw();
    if (!raw) return "none";
    return parseSave(raw) ? "ready" : "stale";
  } catch {
    return "none";
  }
}

export function loadFromStorage(): GameState | null {
  return loadSave()?.state ?? null;
}

function readProgressRaw(): string | null {
  try {
    const current = window.localStorage.getItem(SAVE_KEY);
    if (current) return current;
    const legacy = window.localStorage.getItem(LEGACY_SAVE_KEY);
    if (!legacy) return null;
    window.localStorage.setItem(SAVE_KEY, legacy);
    return legacy;
  } catch {
    return null;
  }
}

export function loadSave(): {
  state: GameState;
  presentation: Presentation;
} | null {
  try {
    return parseSave(readProgressRaw());
  } catch {
    return null;
  }
}

export function writeToStorage(
  state: GameState,
  presentation?: Presentation,
): void {
  try {
    window.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify(serialize(state, presentation)),
    );
  } catch {
    /* private mode */
  }
}

export function clearStorage(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}

/** Paragraphs of the old, unbroken prologue that came before the infirmary. */
const GATE_PARAGRAPHS = 19;

/** The prologue once ran unbroken from the gate to the storehouse. Those readers never let the clasp fall. */
function withClaspAtTheGate(
  state: GameState,
  presentation: Presentation,
): { state: GameState; presentation: Presentation } {
  const gate = state.visited.indexOf("prologue");
  if (gate < 0 || state.visited[gate + 1] !== "prologue_equipment") return { state, presentation };
  const visited = [...state.visited];
  visited.splice(gate + 1, 0, "prologue_ask_brenor", "prologue_clasp", "prologue_clasp_held", "prologue_news");
  const { cursor } = presentation;
  const at = cursor.sceneId === "prologue" ? Number(/^p:(\d+)$/.exec(cursor.blockId)?.[1] ?? -1) : -1;
  return {
    state: {
      ...state,
      visited,
      decisions: [{ sceneId: "prologue", choiceId: "ask_brenor" }, ...state.decisions],
      flags: [...state.flags, "story_roll:prologue_clasp:4"],
    },
    presentation: at < GATE_PARAGRAPHS - 2
      ? presentation
      : {
          ...presentation,
          cursor: { ...cursor, sceneId: "prologue_news", blockId: `p:${Math.max(0, at - GATE_PARAGRAPHS)}` },
        },
  };
}

/** Paragraphs of the gate that are now before the rider comes, in the scenes of the yard. */
const YARD_PARAGRAPHS = 4;

/** Readers from before the lesson in the yard and the man in the apron: for them he was asked when he saw the healer. */
function withTheApron(
  state: GameState,
  presentation: Presentation,
): { state: GameState; presentation: Presentation } {
  const asked = state.decisions.findIndex((entry) => entry.sceneId === "prologue" && entry.choiceId.startsWith("ask_"));
  const { cursor } = presentation;
  const at = Number(/^p:(\d+)$/.exec(cursor.blockId)?.[1] ?? -1);
  if (asked < 0) {
    // Still at the gate, before any answer.
    return state.sceneId === "prologue" && at >= SCENE_BY_ID.prologue!.paragraphs.length
      ? { state, presentation: { ...presentation, cursor: defaultCursor("prologue") } }
      : { state, presentation };
  }
  const visited = [...state.visited];
  visited.splice(visited.indexOf("prologue") + 1, 0, "prologue_spar_told", "prologue_strap", "prologue_rider");
  const news = visited.indexOf("prologue_news");
  if (news >= 0) {
    visited.splice(news, 0, "prologue_apron", "prologue_apron_ask", "prologue_apron_fight", "prologue_apron_won",
      "prologue_apron_after", "prologue_apron_lock");
  }
  const decisions = [...state.decisions];
  decisions.splice(asked, 1,
    { sceneId: "prologue", choiceId: "spar_tell" },
    { sceneId: "prologue_rider", choiceId: state.decisions[asked]!.choiceId },
    ...(news >= 0 ? [{ sceneId: "prologue_apron", choiceId: "apron_ask" }] : []));
  let moved = cursor;
  if (cursor.sceneId === "prologue" && (at >= YARD_PARAGRAPHS || cursor.blockId === "choices")) {
    moved = { ...cursor, sceneId: "prologue_rider", blockId: at < 0 ? cursor.blockId : `p:${at - YARD_PARAGRAPHS}` };
  } else if (cursor.sceneId === "prologue_news" && at >= 1) {
    // The commander asks about the dead man first, and after the messenger dies they speak of him again.
    moved = { ...cursor, blockId: `p:${at + (at > 33 ? 23 : 7)}` };
  }
  return { state: { ...state, visited, decisions }, presentation: { ...presentation, cursor: moved } };
}

/** Readers from before the guard at the kilns: he did not see them, and both nights on the river went quietly. */
function withTheGuardPassed(
  state: GameState,
  presentation: Presentation,
): { state: GameState; presentation: Presentation } {
  const visited = [...state.visited];
  const kilns = visited.indexOf("kilns");
  if (kilns >= 0 && !visited.includes("kilns_guard")) visited.splice(kilns + 1, 0, "kilns_guard", "kilns_guard_passed", "kilns_choice");
  const day = visited.indexOf("boat_day");
  if (day >= 0 && !visited.includes("boat_night")) visited.splice(day, 0, "boat_night");
  const ambush = visited.indexOf("boat_ambush");
  if (ambush >= 0 && !visited.includes("boat_last_night")) visited.splice(ambush, 0, "boat_last_night", "boat_last_held");
  // Before 2 January 2027 these roads ran straight into the cell.
  const taken: string[] = [];
  for (const [road, lost, cell] of [["a3b", "a3b_lost", "a3b_kilns"], ["b1a_capture", "b1a_lost", "b1a_cell"], ["b2b_capture", "b2b_dragged", "b2b_cell"], ["c2c", "c2c_found", "c2c_cell"], ["c3a_wait", "c3a_lost", "c2c_cell"]] as const) {
    const at = visited.indexOf(cell);
    if (at > 0 && visited[at - 1] === road) { visited.splice(at, 0, lost); taken.push(road); }
  }
  if (visited.length === state.visited.length) return { state, presentation };
  const rolled = (["kilns_guard", "boat_last_night"] as const)
    .filter((id) => visited.includes(id) && !state.flags.some((flag) => flag.startsWith(`story_roll:${id}:`)))
    .map((id) => `story_roll:${id}:4`);
  const { cursor } = presentation;
  const stale = cursor.sceneId === "kilns" || ["kilns_watch", "boat_day", "boat_ambush"].includes(cursor.sceneId) || taken.includes(cursor.sceneId);
  const sceneId = cursor.sceneId === "kilns" ? "kilns_choice" : cursor.sceneId;
  return {
    state: {
      ...state,
      visited,
      sceneId: state.sceneId === "kilns" ? "kilns_choice" : state.sceneId,
      flags: [...state.flags, ...rolled],
      decisions: state.decisions.map((entry) => entry.sceneId === "kilns" ? { ...entry, sceneId: "kilns_choice" } : entry),
    },
    presentation: stale ? { ...presentation, cursor: defaultCursor(sceneId) } : presentation,
  };
}
