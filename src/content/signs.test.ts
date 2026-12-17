import { describe, expect, it } from "vitest";
import { createInitialState } from "@/engine/state";
import { visibleSigns } from "./signs";

describe("signs", () => {
  it("shows nothing at the start", () => {
    expect(visibleSigns(createInitialState())).toEqual([]);
  });

  it("shows only earned signs", () => {
    const state = {
      ...createInitialState(),
      flags: ["saw_seal", "order_known", "know_draught", "brenor_freed"],
      visited: ["kilns_watch", "rite"],
    };
    const labels = visibleSigns(state).map((sign) => sign.label);
    expect(labels).toEqual(
      expect.arrayContaining(["Трите резки", "Печатът", "Заповедта", "Чашата", "Бренор", "Радмир"]),
    );
    expect(labels).not.toContain("Халката");
  });

  it("does not show the cup or the seal before they are learned", () => {
    const state = { ...createInitialState(), flags: ["brenor_inside"] };
    const labels = visibleSigns(state).map((sign) => sign.label);
    expect(labels).toEqual(["Бренор"]);
  });
});
