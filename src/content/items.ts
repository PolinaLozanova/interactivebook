import type { CatalogItem, QuestItem } from "@/engine/types";

export const CATALOG: CatalogItem[] = [
  {
    id: "herbal_kit",
    name: "Билков лечебен комплект",
    description:
      "Бинтове и мехлем за превързване на безопасно място извън бой. Възстановява 6 живот, без да надхвърля максимума. За една употреба.",
    kind: "consumable",
    heal: 6,
  },
  {
    id: "antivenom",
    name: "Противоотрова",
    description:
      "Една доза срещу определени отрови; не възстановява вече загубения живот. Домакинът те предупреждава: „Това е същото средство, което пазим в лечебницата. Срещу отровата на вестоносеца не помогна. Не разчитай да спира всичко.“",
    kind: "consumable",
  },
  {
    id: "smoke_vial",
    name: "Димна стъкленица",
    description:
      "Създава гъст дим за прикриване или бягство, когато мястото и вятърът позволяват. За една употреба.",
    kind: "consumable",
  },
  {
    id: "fire_mix",
    name: "Огнена смес",
    description:
      "Запалва горими препятствия или се използва срещу уязвим противник. Действието и рискът се посочват в съответната ситуация. За една употреба.",
    kind: "consumable",
  },
  {
    id: "rope_hook",
    name: "Въже с кука",
    description:
      "За катерене, спускане и преодоляване на препятствия. Използва се многократно, ако успееш да го прибереш.",
    kind: "reusable",
  },
  {
    id: "lockpicks",
    name: "Шперцове",
    description:
      "Комплект за обикновени ключалки. Успехът се определя с проверка на шанса. Използват се многократно, освен ако изрично не бъдат повредени.",
    kind: "reusable",
  },
  {
    id: "snare",
    name: "Капан за крака",
    description:
      "За предварително подготвена засада или забавяне на преследвач. Нужни са време и подходящ терен. След употреба се премахва от инвентара.",
    kind: "consumable",
  },
  {
    id: "steel_mirror",
    name: "Огледало от полирана стомана",
    description:
      "За оглеждане зад ъгъл, подаване на светлинен сигнал и други подходящи действия. Използва се многократно.",
    kind: "reusable",
  },
  {
    id: "trail_rations",
    name: "Походна храна",
    description:
      "Една порция. Възстановява 4 живот при безопасна почивка, без да надхвърля максимума. Можеш да получиш този ефект най-много веднъж между две пътувания.",
    kind: "consumable",
    heal: 4,
  },
  {
    id: "signal_flare",
    name: "Сигнална ракета",
    description:
      "За повикване на помощ или отвличане на внимание. Полезна е само ако има кой да я види; може да издаде и твоето място. За една употреба.",
    kind: "consumable",
  },
];

export const QUEST_ITEMS: QuestItem[] = [
  {
    id: "brenor_clasp",
    name: "Закопчалката на Бренор",
    description:
      "Бронзова закопчалка за плащ. По ръба ѝ е издълбан прост знак — три къси резки.",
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
];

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
