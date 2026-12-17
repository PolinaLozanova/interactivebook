import { qtyOf } from "@/engine/inventory";
import type { GameState } from "@/engine/types";

export type Sign = {
  id: string;
  label: string;
  note: string;
  visible: (state: GameState) => boolean;
};

const hasAnyFlag = (state: GameState, flags: string[]): boolean =>
  flags.some((flag) => state.flags.includes(flag));

export const SIGNS: Sign[] = [
  {
    id: "three_cuts",
    label: "Трите резки",
    note: "На камъка до пътеката.",
    visible: (state) =>
      state.visited.includes("kilns_watch") || state.visited.includes("path_meet"),
  },
  {
    id: "seal",
    label: "Печатът",
    note: "Кръг, черта, точка.",
    visible: (state) => hasAnyFlag(state, ["saw_seal", "alden_seal", "seal_sketch"]),
  },
  {
    id: "cloak_ring",
    label: "Халката",
    note: "Сплесната халка.",
    visible: (state) => qtyOf(state.inventory, "cloak_ring") > 0,
  },
  {
    id: "order",
    label: "Заповедта",
    note: "Името на баща ти.",
    visible: (state) => state.flags.includes("order_known"),
  },
  {
    id: "cup",
    label: "Чашата",
    note: "Бренор ще откаже.",
    visible: (state) => hasAnyFlag(state, ["know_draught", "brenor_reached"]),
  },
  {
    id: "father",
    label: "Баща ти",
    note: "Името на баща ти.",
    visible: (state) => hasAnyFlag(state, ["know_father", "order_known"]),
  },
  {
    id: "radmir",
    label: "Радмир",
    note: "Името под пръстена.",
    visible: (state) => state.visited.includes("rite") || state.flags.includes("heard_vael"),
  },
  {
    id: "brenor",
    label: "Бренор",
    note: "Жив е.",
    visible: (state) =>
      hasAnyFlag(state, ["brenor_freed", "brenor_inside", "brenor_reached"]),
  },
  {
    id: "deren",
    label: "Дерен",
    note: "Върви с теб.",
    visible: (state) => state.flags.includes("deren_with"),
  },
  {
    id: "gloves",
    label: "Мъжът с ръкавиците",
    note: "Не сваля ръкавици.",
    visible: (state) => hasAnyFlag(state, ["witnessed_ramp", "met_gloves"]),
  },
];

export function visibleSigns(state: GameState): Sign[] {
  return SIGNS.filter((sign) => sign.visible(state));
}
