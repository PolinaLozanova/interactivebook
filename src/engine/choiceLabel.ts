import { UI } from "@/content/ui";

const ROUTE_TAIL = /\s*[—–-]\s*Продължи към[^]*$/u;
const LOCKED_TEASE = /^Ако имаш [^,]+/u;

/** The question or action, without the "Продължи към глава …" route. */
export function visibleChoiceLabel(label: string): string {
  const face = label.replace(ROUTE_TAIL, "").trim();
  return face || label.trim();
}

/** A locked option names the missing thing and stops before the plan. */
export function lockedChoiceTease(label: string): string {
  const visible = visibleChoiceLabel(label);
  const tease = LOCKED_TEASE.exec(visible);
  return tease?.[0]?.trim() || visible;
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
