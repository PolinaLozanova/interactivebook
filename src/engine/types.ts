export type SceneId = string;
export type ItemId = string;
export type QuestItemId = string;
export type FlagId = string;
export type RouteId = "a" | "b" | "c";

export type ItemKind = "consumable" | "reusable";

export type CatalogItem = {
  id: ItemId;
  name: string;
  description: string;
  kind: ItemKind;
  heal?: number;
};

export type QuestItem = {
  id: QuestItemId;
  name: string;
  description: string;
};

export type Effect =
  | { type: "setRoute"; route: RouteId }
  | { type: "addItem"; itemId: ItemId; qty: number }
  | { type: "addQuestItem"; itemId: QuestItemId }
  | { type: "removeQuestItem"; itemId: QuestItemId }
  | { type: "setFlag"; flag: FlagId }
  | { type: "setHealth"; health: number }
  | { type: "heal"; amount: number }
  | { type: "confiscateGear" }
  | { type: "restoreGear" };

export type Choice = {
  id: string;
  label: string;
  to?: SceneId;
  effects?: Effect[];
  unwritten?: boolean;
  requires?: { itemId: ItemId; qty: number };
  requiresFlags?: FlagId[];
  requiresAnyFlags?: FlagId[];
  absentFlags?: FlagId[];
  requiresAnyVisited?: SceneId[];
  /** A heal that must not spend the item while life is already full. */
  requiresWounded?: boolean;
  /** One line in the hero's voice. The diary uses the choice label when this is absent. */
  diary?: string;
  /** Where a full pack sends the reader if they pass on the find. */
  declineTo?: SceneId;
};

export type PendingGain = {
  itemId: ItemId;
  qty: number;
  acceptTo: SceneId;
  declineTo: SceneId;
};

export type SceneVariant = {
  choiceId?: string;
  flags?: FlagId[];
  absent?: FlagId[];
  visited?: SceneId[];
  notVisited?: SceneId[];
  paragraphs: string[];
};

export type Scene = {
  id: SceneId;
  kicker?: string;
  title?: string;
  paragraphs: string[];
  variants?: SceneVariant[];
  variantMode?: "append" | "first";
  closingParagraphs?: string[];
  continueTo?: SceneId;
  /** Leave the next scene behind a page turn so its effects occur in order. */
  check?: {
    onPass: SceneId;
    onFail: SceneId;
    damage?: number;
    onDefeat?: SceneId;
    /** A miss hurts but leaves at least one life. */
    spares?: boolean;
  };
  continueLabel?: string;
  choices?: Choice[];
  kind?: "read" | "equipment" | "unwritten";
  enterEffects?: Effect[];
  /** Characters who are actually on stage in this scene. */
  meets?: string[];
};

export type ReadingCursor = {
  sceneId: SceneId;
  blockId: string;
  word: number;
};

export type FontScale = 90 | 100 | 118;

export type Presentation = {
  cursor: ReadingCursor;
  fontScale: FontScale;
};

export type A1aGuardId = "g1" | "g2";

export type A1aGuard = {
  hp: number;
  active: boolean;
  held: boolean;
  trapped: boolean;
  joinsAtRound: number | null;
};

export type HpSnapshot = { before: number; after: number };

export type A1aRoundLog = {
  round: number;
  targetId: A1aGuardId;
  participants: {
    id: "kalian" | A1aGuardId;
    die: number;
    skill: number;
    total: number;
  }[];
  hits: { from: "kalian" | A1aGuardId; to: "kalian" | A1aGuardId; amount: number }[];
  kalianHp: HpSnapshot;
  guardHp: Record<A1aGuardId, HpSnapshot>;
  note?: string;
};

export type HutCareId = "herbal" | "food" | "treat" | "cloth";

export type EncounterId =
  | "a1a"
  | "a1b"
  | "a1c"
  | "c1a"
  | "c1c"
  | "prologue_spar"
  | "prologue_apron_fight"
  | "kilns_guard_fight"
  | "boat_found_fight"
  | "a3b_fight"
  | "b1a_fight"
  | "c3a_fight"
  | "edrian"
  | "rite_edrian"
  | "vael";

export type EncounterBranch =
  | "ditch"
  | "woodpile"
  | "trap"
  | "sword"
  | "rasp"
  | "hold"
  | "flee"
  | "quiet"
  | "forest"
  | "ambush";

export type A1aEncounter = {
  id: EncounterId;
  branch: EncounterBranch;
  derenRoll?: number;
  derenStatus: "original" | "new_injury" | "dead";
  derenTreated: boolean;
  clothAid: boolean;
  careOffered: HutCareId[];
  careUsed: HutCareId[];
  combatStarted: boolean;
  round: number;
  phase: "combat" | "victory" | "defeat";
  selectedTarget: A1aGuardId | null;
  lastResolvedRound: number;
  lastRound: A1aRoundLog | null;
  rounds: A1aRoundLog[];
  aftermathRevealed: boolean;
  guards: Record<A1aGuardId, A1aGuard>;
  bossKind?: "edrian" | "vael_man" | "vael_spirit";
  bossAtRite?: boolean;
  /** Kalian has heard what the man with the gloves is called. */
  bossNamed?: boolean;
  bossMaxHp?: number;
  bossSealHits?: number;
  bossEnraged?: boolean;
  bossMirrorUsed?: boolean;
  bossRecordUsed?: boolean;
  bossFireUsed?: boolean;
};

export type GameState = {
  sceneId: SceneId;
  selectedRoute: RouteId | null;
  visited: SceneId[];
  appliedEnter: SceneId[];
  decisions: { sceneId: SceneId; choiceId: string }[];
  health: number;
  maxHealth: number;
  combatSkill: number;
  willpower: number;
  corruption: number;
  maxCorruption: number;
  inventory: Record<ItemId, number>;
  confiscatedInventory: Record<ItemId, number>;
  draftLoadout: Record<ItemId, number>;
  equipmentConfirmed: boolean;
  questItems: QuestItemId[];
  confiscatedQuestItems: QuestItemId[];
  flags: FlagId[];
  foodUsedThisTravel: boolean;
  unwrittenChoice: { id: string; label: string } | null;
  pendingGain: PendingGain | null;
  encounter: A1aEncounter | null;
  pastEncounters?: A1aEncounter[];
  /** Life Edran was left with after a night retreat. The rite duel starts from it. */
  edrianHp?: number;
  /** Characters met in this playthrough. */
  met: string[];
  /** The ending page already counted this playthrough. */
  finaleNoted: boolean;
};

export const SAVE_VERSION = 3;
export const COMPATIBLE_SAVE_VERSIONS = [3] as const;

export type SaveFile = {
  version: number;
  contentVersion?: string;
  savedAt: string;
  state: GameState;
  presentation?: Presentation;
};
