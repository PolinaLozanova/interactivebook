import manuscript from "../../docs/items.json";
import type { CatalogItem, QuestItem } from "@/engine/types";

const CONSUMABLE_IDS = new Set([
  "herbal_kit",
  "antidote",
  "smoke_vial",
  "fire_mix",
  "leg_trap",
  "signal_flare",
  "stern_wedge",
  "cloak_ring",
]);

const HEAL_BY_ID: Record<string, number> = {
  herbal_kit: 6,
};

function toCatalogItem(item: { id: string; name: string; description: string }): CatalogItem {
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    kind: CONSUMABLE_IDS.has(item.id) ? "consumable" : "reusable",
    heal: HEAL_BY_ID[item.id],
  };
}

/** Offered at departure. Found items are not in this list. */
export const STARTING_CATALOG: CatalogItem[] = manuscript.items.map(toCatalogItem);

export const CATALOG: CatalogItem[] = [
  ...STARTING_CATALOG,
  ...(manuscript.finds ?? []).map(toCatalogItem),
];

export const QUEST_ITEMS: QuestItem[] = [
  {
    id: "kitchen_knife",
    name: "Къс кухненски нож",
    description: "Къс нож, даден ти от готвача в Северния пост.",
  },
  {
    id: "armory_keys",
    name: "Ключове на оръжейната",
    description: "Ключовете от колана на пазача пред старата оръжейна.",
  },
  {
    id: "brenor_clasp",
    name: "Закопчалката на Бренор",
    description:
      "Бронзова закопчалка за плащ. По ръба ѝ е издълбан прост знак — три къси резки.",
  },
  {
    id: "fortress_map",
    name: "Карта",
    description: "Пътищата и горските пътеки около Северния пост.",
  },
  {
    id: "cooperation_order",
    name: "Писмена заповед",
    description: "Заповед за съдействие от местната стража.",
  },
  {
    id: "seal_sketch",
    name: "Чертеж на печата",
    description: "Лист с въгленов чертеж на печата върху вратата под кулата.",
  },
  {
    id: "post_courier_report",
    name: "Доклад от поста",
    description: "Раненият в лечебницата е мъртъв. Неизвестен натрапник е избягал с чертежа на печата.",
  },
  {
    id: "father_order",
    name: "Стара заповед",
    description: "Пожълтял лист от сандъка в седалището. На него е името на баща ти.",
  },
  {
    id: "radmir_ring",
    name: "Пръстен с тъмен камък",
    description: "Остана на стъпалата, когато Радмир избяга. По-малък е, отколкото го помниш.",
  },
];

export const CONFISCATED_QUEST_IDS = [
  "fortress_map",
  "cooperation_order",
] as const;

export const GEAR_CONFISCATED_FLAG = "gear_confiscated";

export const BASE_GEAR = [
  { id: "sword", name: "Меч" },
  { id: "armor", name: "Обикновена броня" },
  { id: "clothes", name: "Дрехи" },
  { id: "waterskin", name: "Пълна манерка" },
] as const;

export const CATALOG_BY_ID = Object.fromEntries(
  CATALOG.map((item) => [item.id, item]),
) as Record<string, CatalogItem>;

export const QUEST_BY_ID = Object.fromEntries(
  QUEST_ITEMS.map((item) => [item.id, item]),
) as Record<string, QuestItem>;

/** The clasp keeps the mark of the fall at the gate. */
export function questItemNote(id: string, flags: readonly string[]): string {
  const note = QUEST_BY_ID[id]?.description ?? "";
  return id === "brenor_clasp" && flags.includes("clasp_scratched")
    ? `${note} До тях има прясна драскотина. Изпусна я върху камъните при портата.`
    : note;
}

/** The picture that goes with it. */
export function questItemLook(id: string, flags: readonly string[]): string {
  return id === "brenor_clasp" && flags.includes("clasp_scratched") ? "brenor_clasp-scratched" : id;
}
