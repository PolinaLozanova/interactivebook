import { describe, expect, it } from "vitest";
import { SCENE_BY_ID } from "@/content/scenes";
import {
  CHOICE_NEED_COLOR,
  choiceRequirement,
  lockedChoiceTease,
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

  it("teases a locked action without the plan", () => {
    const choices = Object.values(SCENE_BY_ID).flatMap((scene) => scene.choices ?? []);
    const smoke = choices.find((choice) => choice.id === "a1a");
    const trap = choices.find((choice) => choice.id === "a1b_trap");
    expect(lockedChoiceTease(smoke?.label ?? "")).toBe("Ако имаш димна стъкленица");
    expect(lockedChoiceTease(smoke?.label ?? "")).not.toContain("Дерен");
    expect(lockedChoiceTease(trap?.label ?? "")).toBe("Ако имаш капан за крака");
    expect(lockedChoiceTease(trap?.label ?? "")).not.toContain("стъпало");
    expect(choiceRequirement("smoke_vial")).toBe("Нужна е поне една димна стъкленица.");
    expect(choiceRequirement("leg_trap")).toBe("Нямаш капан за крака.");
    expect(choiceRequirement("antidote")).toBe("Нужна е поне една доза противоотрова.");
  });

  it("keeps the requirement line at WCAG AA contrast", () => {
    expect(contrast(CHOICE_NEED_COLOR, "#fffaf0")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(CHOICE_NEED_COLOR, "#f3ead8")).toBeGreaterThanOrEqual(4.5);
  });
});
