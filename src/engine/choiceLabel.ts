import { UI } from "@/content/ui";
import { qtyOf } from "./inventory";

const ROUTE_TAIL = /\s*[—–-]\s*Продължи към[^]*$/u;

/** The question or action, without the "Продължи към глава …" route. */
export function visibleChoiceLabel(label: string): string {
  const face = label.replace(ROUTE_TAIL, "").trim();
  return face || label.trim();
}

/** Ink on the parchment that stays above WCAG AA 4.5:1. */
export const CHOICE_NEED_COLOR = "#3f2d1c";

const REQUIREMENT: Record<string, string> = {
  smoke_vial: UI.needsSmoke,
  leg_trap: UI.needsTrap,
  antidote: UI.needsAntidote,
};

export function choiceRequirement(itemId: string): string | null {
  return REQUIREMENT[itemId] ?? null;
}

export function storyChoiceDisplay(
  choice: { id: string; label: string; unwritten?: boolean; requires?: { itemId: string; qty: number } },
  chosen: string | null | undefined,
  inventory?: Parameters<typeof qtyOf>[0],
) {
  const selected = chosen === choice.id;
  const requirement = choice.requires;
  const unmet = !selected && inventory != null && requirement != null &&
    qtyOf(inventory, requirement.itemId) < requirement.qty;
  const unavailable = !selected && Boolean(chosen || choice.unwritten || unmet);
  return {
    selected,
    unavailable,
    className: selected ? "choice-btn chosen" : unavailable ? "choice-btn locked" : "choice-btn",
    label: visibleChoiceLabel(choice.label),
    note: selected ? null : choice.unwritten ? UI.pending : unmet && requirement
      ? choiceRequirement(requirement.itemId)
      : null,
  };
}
