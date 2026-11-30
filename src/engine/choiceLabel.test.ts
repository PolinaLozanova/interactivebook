import { describe, expect, it } from "vitest";
import { SCENE_BY_ID } from "@/content/scenes";
import {
  CHOICE_NEED_COLOR,
  choiceRequirement,
  storyChoiceDisplay,
  visibleChoiceLabel,
} from "./choiceLabel";

function channel(hex: string, index: number) {
  const value = Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const red = channel(hex, 0);
  const green = channel(hex, 1);
  const blue = channel(hex, 2);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(foreground: string, background: string) {
  const light = Math.max(luminance(foreground), luminance(background));
  const dark = Math.min(luminance(foreground), luminance(background));
  return (light + 0.05) / (dark + 0.05);
}

describe("choice labels", () => {
  it("shows the quoted question without the route", () => {
    const labels = ["„Сигурен ли си?“ — Продължи към глава 2."];

    for (const label of labels) {
      const face = visibleChoiceLabel(label);
      expect(face).not.toMatch(/Продължи към/);
      expect(face.startsWith("„")).toBe(true);
      expect(face.endsWith("?“")).toBe(true);
      expect(face.length).toBeLessThan(label.length / 2);
    }
  });

  it("names the required items", () => {
    expect(choiceRequirement("smoke_vial")).toBe("Нужна е поне една димна стъкленица.");
    expect(choiceRequirement("leg_trap")).toBe("Необходим е капан за крака.");
    expect(choiceRequirement("antidote")).toBe("Нужна е поне една доза противоотрова.");
  });

  it("uses the same disabled presentation before and after a choice", () => {
    const trap = {
      id: "trap",
      label: "Ако имаш капан за крака, поставяш го под стъпалото.",
      requires: { itemId: "leg_trap", qty: 1 },
    };
    const missing = storyChoiceDisplay(trap, null, {});
    const passed = storyChoiceDisplay(trap, "sword", {});
    const pending = storyChoiceDisplay({ id: "next", label: "Продължаваш.", unwritten: true }, null);
    expect(missing.className).toBe("choice-btn locked");
    expect(passed.className).toBe(missing.className);
    expect(pending.className).toBe(missing.className);
    expect(passed.note).toBe(missing.note);
    expect(pending.note).toBeTruthy();
    expect(storyChoiceDisplay(trap, trap.id, {})).toMatchObject({
      className: "choice-btn chosen",
      note: null,
    });
  });

  it("keeps the same action and only adds a requirement when the item is missing", () => {
    for (const [id, itemId] of [
      ["a1a", "smoke_vial"],
      ["a1b_trap", "leg_trap"],
      ["b1b_smoke", "smoke_vial"],
    ] as const) {
      const choice = Object.values(SCENE_BY_ID).flatMap((scene) => scene.choices ?? [])
        .find((choice) => choice.id === id)!;
      const available = storyChoiceDisplay(choice, null, { [itemId]: 1 });
      expect(available.unavailable).toBe(false);
      expect(available.label).not.toMatch(/^Ако имаш/u);
      expect(available.note).toBeNull();
      const locked = storyChoiceDisplay(choice, null, {});
      expect(locked.label).toBe(available.label);
      expect(locked.unavailable).toBe(true);
      expect(locked.note).toBe(choiceRequirement(itemId));
    }
  });

  it("keeps the requirement line at WCAG AA contrast", () => {
    expect(contrast(CHOICE_NEED_COLOR, "#fffaf0")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(CHOICE_NEED_COLOR, "#f3ead8")).toBeGreaterThanOrEqual(4.5);
  });
});
