import type { GameState } from "@/engine/types";

export function buildRecap(state: GameState): string[] {
  const lines: string[] = [];
  if (state.visited.includes("kilns_watch")) lines.push("Стигна до пещите и видя как товарят ковчега.");
  if (state.flags.includes("brenor_freed")) lines.push("Бренор е свободен.");
  else if (state.flags.includes("brenor_inside")) lines.push("Бренор е зад решетките.");
  const aldenNamed = state.visited.includes("bank_after");
  if (state.flags.includes("met_alden") && !aldenNamed) {
    lines.push(
      state.flags.includes("deren_with") ? "Сержантът и Дерен са с теб." : "Сержантът е с теб.",
    );
  } else if (state.flags.includes("met_alden") && state.flags.includes("deren_with")) {
    lines.push("Алден и Дерен са с теб.");
  } else if (state.flags.includes("met_alden")) {
    lines.push("Алден е с теб.");
  } else if (state.flags.includes("deren_with")) {
    lines.push("Дерен е с теб.");
  }
  if (state.flags.includes("order_known")) lines.push("Носиш заповедта.");
  else if (state.flags.includes("know_draught") || state.flags.includes("brenor_reached")) {
    lines.push("Знаеш за чашата.");
  } else if (
    state.flags.includes("saw_seal") ||
    state.flags.includes("alden_seal") ||
    state.flags.includes("seal_sketch")
  ) {
    lines.push("Печатът не е просто знак.");
  }
  return lines.slice(0, 4);
}
