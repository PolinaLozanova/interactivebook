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
  | { type: "setFlag"; flag: FlagId };

export type Choice = {
  id: string;
  label: string;
  to?: SceneId;
  effects?: Effect[];
  unwritten?: boolean;
};

export type Scene = {
  id: SceneId;
  kicker?: string;
  title?: string;
  paragraphs: string[];
  continueTo?: SceneId;
  continueLabel?: string;
  choices?: Choice[];
  kind?: "read" | "equipment" | "unwritten";
  enterEffects?: Effect[];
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
  draftLoadout: Record<ItemId, number>;
  equipmentConfirmed: boolean;
  questItems: QuestItemId[];
  flags: FlagId[];
  foodUsedThisTravel: boolean;
  unwrittenChoice: { id: string; label: string } | null;
};

export const SAVE_VERSION = 1;

export type SaveFile = {
  version: number;
  savedAt: string;
  state: GameState;
};
