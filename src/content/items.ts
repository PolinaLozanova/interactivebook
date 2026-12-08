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
      "Бронзова закопчалка за плащ. По ръба ѝ е издълбан прост знак - три къси резки.",
  },
  {
    id: "fortress_map",
    name: "Карта",
    description: "Карта, дадена от началника на крепостта преди потеглянето.",
  },
  {
    id: "cooperation_order",
    name: "Писмена заповед",
    description: "Заповед за съдействие от местната стража.",
  },
  {
    id: "mill_receipt",
    name: "Разписка за два чувала",
    description:
      "Неподписана разписка за два чувала. В графата за получател няма име.",
  },
  {
    id: "mill_waybill",
    name: "Товарен лист",
    description:
      "Товарен лист за осем чувала: два за северния пост, шест за старите въглищарски пещи. Мястото за подпис на получателя е празно.",
  },
  {
    id: "mill_orven_order",
    name: "Заповед за превоза",
    description:
      "Заповед от вчера с името и печата на Орвен. Войниците поемат товаренето и превоза; документите за доставките се подготвят в мелницата.",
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
    id: "mill_envoy_note",
    name: "Бележка от пратеника",
    description:
      "„Донеси стария товарен лист при пещите. Предай го лично на човека с белите ръкавици.“",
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
