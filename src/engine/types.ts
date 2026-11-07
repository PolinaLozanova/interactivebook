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
  requires?: { itemId: ItemId; qty: number };
};

export type IllustrationLayout = "full" | "inline";

export type SceneIllustration = {
  afterParagraph: number;
  layout: IllustrationLayout;
  src?: string;
  alt: string;
};

export type Scene = {
  id: SceneId;
  kicker?: string;
  title?: string;
  paragraphs: string[];
  closingParagraphs?: string[];
  continueTo?: SceneId;
  continueLabel?: string;
  choices?: Choice[];
  kind?: "read" | "equipment" | "unwritten";
  enterEffects?: Effect[];
  illustration?: SceneIllustration;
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

export const SAVE_VERSION = 3;
export const COMPATIBLE_SAVE_VERSIONS = [3] as const;

export type SaveFile = {
  version: number;
  contentVersion?: string;
  savedAt: string;
  state: GameState;
  presentation?: Presentation;
};
