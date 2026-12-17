import { describe, expect, it } from "vitest";
import { buildRecap } from "./recap";
import { createInitialState } from "./state";

describe("recap", () => {
  it("is empty at the start", () => {
    expect(buildRecap(createInitialState())).toEqual([]);
  });

  it("keeps only what the route has earned", () => {
    const state = {
      ...createInitialState(),
      visited: ["bank_after"],
      flags: ["brenor_freed", "met_alden", "deren_with", "order_known", "know_draught"],
    };
    const lines = buildRecap(state);
    expect(lines).toContain("Бренор е свободен.");
    expect(lines).toContain("Алден и Дерен са с теб.");
    expect(lines).toContain("Носиш заповедта.");
    expect(lines.length).toBe(3);
  });

  it("does not name Alden before the shore scene", () => {
    const state = { ...createInitialState(), flags: ["met_alden"] };
    expect(buildRecap(state)).toEqual(["Сержантът е с теб."]);
  });

  it("keeps the cup when the order is still unknown", () => {
    const state = { ...createInitialState(), flags: ["know_draught"] };
    expect(buildRecap(state)).toEqual(["Знаеш за чашата."]);
  });

  it("does not reveal an unvisited kiln or an unknown cup", () => {
    const state = { ...createInitialState(), flags: ["brenor_inside"] };
    expect(buildRecap(state)).toEqual(["Бренор е зад решетките."]);
  });
});
