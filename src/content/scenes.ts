import manuscript from "../../docs/scenes.json";
import type { Choice, Effect, Scene, SceneId, SceneVariant } from "@/engine/types";

type ManuscriptEffect = {
  type: Effect["type"];
  route?: "a" | "b" | "c";
  itemId?: string;
  qty?: number;
  flag?: string;
  health?: number;
  amount?: number;
};

type ManuscriptChoice = {
  id: string;
  label: string;
  target?: string;
  availability?: string;
  effects?: ManuscriptEffect[];
  requires?: { item: string; quantity: number };
  requiresFlags?: string[];
  requiresAnyFlags?: string[];
  absentFlags?: string[];
  requiresAnyVisited?: string[];
  requiresWounded?: boolean;
  diary?: string;
  declineTo?: string;
};

type ManuscriptVariant = {
  choiceId?: string;
  flags?: string[];
  absent?: string[];
  visited?: string[];
  paragraphs: string[];
};

type ManuscriptScene = {
  id: string;
  title?: string;
  status: string;
  kind: string;
  paragraphs: string[];
  variants?: ManuscriptVariant[];
  variantMode?: "append" | "first";
  choices?: ManuscriptChoice[];
  next?: string;
  check?: Scene["check"];
  enterEffects?: ManuscriptEffect[];
  meets?: string[];
};

const CATALOG_LINE = /^\d+\.\s/;
const DEPART_LINE = "Подреждаш товара";

const ENTER_EFFECTS: Record<string, Effect[]> = {
  a1: [{ type: "setFlag", flag: "kiln_lead" }],
  a2: [{ type: "setFlag", flag: "kiln_lead" }],
  a1a: [{ type: "setFlag", flag: "hut_alarm" }],
  a1b: [{ type: "setFlag", flag: "hut_alarm" }],
  a1c: [{ type: "setFlag", flag: "hut_alarm" }],
  a2_slit: [
    { type: "setFlag", flag: "brenor_climbed_alone" },
    { type: "setFlag", flag: "deren_named" },
    { type: "setFlag", flag: "deren_promise" },
    { type: "setFlag", flag: "deren_prisoner" },
  ],
  a2_listen: [
    { type: "setFlag", flag: "kiln_cages_heard" },
    { type: "setFlag", flag: "deren_prisoner" },
  ],
  a3b_kilns: [{ type: "confiscateGear" }],
  b1a_cell: [{ type: "confiscateGear" }],
  b2b_cell: [{ type: "confiscateGear" }],
  b3a_kilns: [{ type: "confiscateGear" }],
  c2c_cell: [{ type: "confiscateGear" }],
  c3b_armory: [
    { type: "removeQuestItem", itemId: "cooperation_order" },
    { type: "confiscateGear" },
  ],
  c2b_captive: [
    { type: "removeQuestItem", itemId: "cooperation_order" },
    { type: "confiscateGear" },
  ],
  b3b: [{ type: "addQuestItem", itemId: "mill_orven_order" }],
  a_briefing: [
    { type: "setRoute", route: "a" },
    { type: "setFlag", flag: "brenor_seen_bound" },
    { type: "addQuestItem", itemId: "fortress_map" },
  ],
  b_briefing: [
    { type: "setRoute", route: "b" },
    { type: "setFlag", flag: "orven_named" },
    { type: "addQuestItem", itemId: "fortress_map" },
    { type: "addQuestItem", itemId: "cooperation_order" },
  ],
  c_briefing: [
    { type: "setRoute", route: "c" },
    { type: "setFlag", flag: "knows_third_arch" },
    { type: "addQuestItem", itemId: "fortress_map" },
  ],
};

const CHOICE_EFFECTS: Record<string, Effect[]> = {
  choose_a: [{ type: "setRoute", route: "a" }],
  choose_b: [{ type: "setRoute", route: "b" }],
  choose_c: [{ type: "setRoute", route: "c" }],
  b1a_ask: [{ type: "setFlag", flag: "orven_sent_envoy" }],
  b1b_ask: [{ type: "setFlag", flag: "orven_sent_envoy" }],
};

function isPlayableText(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed !== "***" && !CATALOG_LINE.test(trimmed);
}

function splitParagraphs(scene: ManuscriptScene): {
  paragraphs: string[];
  closingParagraphs: string[];
} {
  const usable = scene.paragraphs.filter(isPlayableText);
  if (scene.id === "c3a_wait") {
    // Both routes converge once Kalian is walking alongside the road behind the coffin.
    const coffin = manuscript.scenes.find((entry) => entry.id === "c2c");
    usable.push(...(coffin?.paragraphs?.slice(-2) ?? []));
  }
  if (scene.id === "b3a_follow_cart" || scene.id === "b3b_follow_cart") {
    const pursuit = manuscript.scenes.find((entry) => entry.id === "b1b_follow_cart");
    usable.push(...(pursuit?.paragraphs?.slice(-6) ?? []));
  }
  if (scene.kind !== "equipment") {
    return { paragraphs: usable, closingParagraphs: [] };
  }
  const departure = usable.findIndex((text) => text.startsWith(DEPART_LINE));
  if (departure < 0) return { paragraphs: usable, closingParagraphs: [] };
  return {
    paragraphs: usable.slice(0, departure),
    closingParagraphs: usable.slice(departure),
  };
}

function playerFacingHeading(title: string): string {
  return title.replace(/^[АБВABC][123][абвabc]?[.)]?\s*[·.]?\s*/u, "").trim();
}

function headingFor(scene: ManuscriptScene): { kicker?: string; title?: string } {
  if (scene.id === "prologue") {
    return { title: scene.title };
  }
  if (scene.kind === "equipment") {
    return { kicker: scene.title };
  }
  if (!scene.title) return {};
  const kicker = playerFacingHeading(scene.title);
  if (!kicker) return {};
  return { kicker };
}

function asEffect(raw: ManuscriptEffect): Effect | null {
  switch (raw.type) {
    case "setFlag":
      return raw.flag ? { type: "setFlag", flag: raw.flag } : null;
    case "setHealth":
      return typeof raw.health === "number" ? { type: "setHealth", health: raw.health } : null;
    case "heal":
      return typeof raw.amount === "number" ? { type: "heal", amount: raw.amount } : null;
    case "setRoute":
      return raw.route ? { type: "setRoute", route: raw.route } : null;
    case "addItem":
      return raw.itemId && raw.qty
        ? { type: "addItem", itemId: raw.itemId, qty: raw.qty }
        : null;
    case "addQuestItem":
      return raw.itemId ? { type: "addQuestItem", itemId: raw.itemId } : null;
    case "removeQuestItem":
      return raw.itemId ? { type: "removeQuestItem", itemId: raw.itemId } : null;
    case "confiscateGear":
      return { type: "confiscateGear" };
    case "restoreGear":
      return { type: "restoreGear" };
    default:
      return null;
  }
}

function asEffects(list: ManuscriptEffect[] | undefined): Effect[] | undefined {
  const effects = (list ?? []).map(asEffect).filter((effect): effect is Effect => effect !== null);
  return effects.length ? effects : undefined;
}

function asVariants(list: ManuscriptVariant[] | undefined): SceneVariant[] | undefined {
  if (!list?.length) return undefined;
  return list.map((variant) => ({
    choiceId: variant.choiceId,
    flags: variant.flags,
    absent: variant.absent,
    visited: variant.visited,
    paragraphs: variant.paragraphs,
  }));
}

function toChoice(raw: ManuscriptChoice, approved: Set<string>): Choice {
  const playable = raw.availability === "playable" && Boolean(raw.target && approved.has(raw.target));
  return {
    id: raw.id,
    label: raw.label,
    to: playable ? raw.target : undefined,
    unwritten: !playable,
    effects: CHOICE_EFFECTS[raw.id] ?? asEffects(raw.effects),
    requires: raw.requires
      ? { itemId: raw.requires.item, qty: raw.requires.quantity }
      : undefined,
    requiresFlags: raw.requiresFlags,
    requiresAnyFlags: raw.requiresAnyFlags,
    absentFlags: raw.absentFlags,
    requiresAnyVisited: raw.requiresAnyVisited,
    requiresWounded: raw.requiresWounded,
    diary: typeof raw.diary === "string" && raw.diary.trim() ? raw.diary.trim() : undefined,
    declineTo: raw.declineTo,
  };
}

function toScene(raw: ManuscriptScene, approved: Set<string>): Scene | null {
  if (raw.status !== "approved") return null;
  const { paragraphs, closingParagraphs } = splitParagraphs(raw);
  const heading = headingFor(raw);
  return {
    id: raw.id,
    kicker: heading.kicker,
    title: heading.title,
    paragraphs,
    closingParagraphs,
    continueTo: raw.next,
    check: raw.check,
    choices: (raw.choices ?? []).map((choice) => toChoice(choice, approved)),
    variants: asVariants(raw.variants),
    variantMode: raw.variantMode,
    kind: raw.kind === "equipment" ? "equipment" : "read",
    enterEffects: ENTER_EFFECTS[raw.id] ?? asEffects(raw.enterEffects),
    meets: raw.meets?.filter((key) => typeof key === "string" && key.length > 0),
  };
}

const approvedIds = new Set(
  (manuscript.scenes as ManuscriptScene[])
    .filter((scene) => scene.status === "approved")
    .map((scene) => scene.id),
);

export const SCENES: Scene[] = (manuscript.scenes as ManuscriptScene[])
  .map((scene) => toScene(scene, approvedIds))
  .filter((scene): scene is Scene => scene !== null);

export const SCENE_BY_ID = Object.fromEntries(
  SCENES.map((scene) => [scene.id, scene]),
) as Record<string, Scene>;

export const START_SCENE_ID: SceneId = manuscript.startScene;
export const CONTENT_VERSION = manuscript.contentVersion;
