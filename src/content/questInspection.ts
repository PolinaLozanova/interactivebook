import type { GameState, QuestItemId } from "@/engine/types";

export const QUEST_INSPECTIONS = {
  brenor_clasp: { kind: "artifact", image: "/images/items/brenor_clasp.png" },
  cooperation_order: {
    kind: "document",
    heading: "До местната стража",
    paragraphs: [
      "С настоящото удостоверявам, че {kalian}, воин от крепостта {varden}, е изпратен по мое поръчение.",
      "Нареждам да му бъде оказано необходимото съдействие при изпълнение на възложената му задача. Той може да поиска нужните сведения от мое име.",
    ],
    issuer: "Командир Мартен",
    issuerTitle: "Началник на крепостта {varden}",
  },
} as const;

export type InspectableQuestId = keyof typeof QUEST_INSPECTIONS;

export function canInspectQuestItem(state: GameState, id: QuestItemId): id is InspectableQuestId {
  return Object.hasOwn(QUEST_INSPECTIONS, id) && state.questItems.includes(id) &&
    !state.confiscatedQuestItems.includes(id);
}
