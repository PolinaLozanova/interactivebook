import { describe, expect, it } from "vitest";
import { applyCast } from "@/content/cast";
import { pictureAfterFall } from "@/content/film";
import { resolveParagraphs } from "@/content/finale";
import { questItemLook, questItemNote } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { visibleSigns } from "@/content/signs";
import { readPrologue } from "./prologue_fixture";
import { createInitialState } from "./state";

const FOURTH = "— Трите ги помня. А четвъртата?";
const told = (id: string, visited: string[], flags: string[]) =>
  resolveParagraphs(SCENE_BY_ID[id]!, { ...createInitialState(), visited: [...visited, id], flags }).map(applyCast);
const count = (lines: string[], text: string) => lines.filter((line) => line === text).length;

describe("Brenor's clasp at the gate", () => {
  it("leads both questions to the same roll", () => {
    for (const ask of ["ask_brenor", "ask_attack"]) {
      expect(readPrologue({ ask }).sceneId).toBe("prologue_equipment");
      expect(readPrologue({ ask, drop: true }).flags).toContain("clasp_scratched");
    }
    expect(readPrologue().flags).not.toContain("clasp_scratched");
    expect(readPrologue({ drop: true }).health).toBe(readPrologue().health);
  });

  it("shows the scratch in the backpack and the diary only after a fall", () => {
    const { flags } = readPrologue({ drop: true });
    expect(questItemNote("brenor_clasp", flags)).toContain("драскотина");
    expect(questItemNote("brenor_clasp", [])).not.toContain("драскотина");
    expect(questItemLook("brenor_clasp", flags)).toBe("brenor_clasp-scratched");
    const sign = (state: ReturnType<typeof readPrologue>) => visibleSigns(state).find(({ id }) => id === "clasp")!.note;
    expect(sign(readPrologue({ drop: true }))).toContain("четвърта");
    expect(sign(readPrologue())).not.toContain("четвърта");
  });

  it("shows the mark in the close-ups too", () => {
    for (const name of ["prologue-clasp", "s1-pro-plan", "s1-pro-plan-bare"]) {
      const marked = pictureAfterFall(name, ["clasp_scratched"]);
      expect(marked).toBe(`${name}-scratched`);
      expect(pictureAfterFall(name, [])).toBe(name);
    }
  });

  it.each([
    ["brenor_talk", ["land_low"], ["brenor_freed"]],
    ["brenor_cell", [], []],
    ["finale_end", [], ["brenor_inside", "seal_delayed"]],
    ["finale_end", [], ["brenor_inside", "edran_cut"]],
  ])("hands it to Brenor once in %s", (id, visited, flags) => {
    const held = told(id, visited, flags);
    const fallen = told(id, visited, [...flags, "clasp_scratched"]);
    expect(count(held, "— Значи момчето с вестта е стигнало.")).toBe(1);
    expect(count(held, FOURTH)).toBe(0);
    expect(count(fallen, FOURTH)).toBe(1);
    expect(count(fallen, "— Значи момчето с вестта е стигнало.")).toBe(0);
  });

  it("does not hand it over again at the end", () => {
    for (const flags of [["brenor_freed"], ["brenor_inside", "brenor_reached", "seal_delayed"], ["brenor_inside", "rite_open"]]) {
      const lines = told("finale_end", [], flags);
      expect(count(lines, "— Значи момчето с вестта е стигнало.")).toBe(0);
    }
  });
});
