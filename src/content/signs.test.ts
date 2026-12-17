import { describe, expect, it } from "vitest";
import { createInitialState } from "@/engine/state";
import { buildRecap } from "@/engine/recap";
import { journalProgress } from "@/engine/journalProgress";
import { visiblePeople, visibleSigns } from "./signs";

describe("journal", () => {
  it("shows nothing before the messenger", () => {
    expect(visibleSigns(createInitialState())).toEqual([]);
    expect(visiblePeople(createInitialState())).toEqual([]);
  });

  it("keeps the river stones distinct from the clasp and the coffin", () => {
    const state = { ...createInitialState(), visited: ["kilns_watch"] };
    expect(visibleSigns(state).map(({ id }) => id)).toEqual(["clasp", "coffin"]);
    state.visited.push("kilns_path");
    expect(visibleSigns(state).find(({ id }) => id === "three_cuts")?.note).not.toContain("пресни");
    state.visited.push("path_pace");
    expect(visibleSigns(state).find(({ id }) => id === "three_cuts")?.note).toContain("пресни");
  });

  it("keeps people separate and does not predict the refusal or reveal Radmir", () => {
    const state = { ...createInitialState(), visited: ["brenor_draught"], flags: ["know_draught", "heard_vael"] };
    expect(visiblePeople(state).map(({ label }) => label)).toEqual(["Бренор", "Орвен"]);
    expect(visibleSigns(state).map(({ label }) => label)).toEqual(["Закопчалката", "Чашата"]);
    expect(visibleSigns(state).find(({ id }) => id === "cup")?.note).not.toMatch(/откаже|отказа/);
    state.visited.push("edrian_down", "rite");
    const names = visiblePeople(state).map(({ label }) => label);
    expect(names).toContain("Радмир");
    expect(names).not.toContain("Едран");
  });

  it("waits for the reader to reach the next scene before summarizing it", () => {
    const game = { ...createInitialState(), visited: ["seat_entry", "brenor_cell", "rite"],
      flags: ["brenor_inside", "brenor_reached", "know_draught"] };
    const before = journalProgress(game, 1);
    expect(visibleSigns(before).map(({ id }) => id)).not.toContain("cup");
    expect(buildRecap(before).join(" ")).not.toMatch(/резето|Радмир/);
    expect(buildRecap(journalProgress(game, 2)).join(" ")).toContain("резето");
    expect(buildRecap(journalProgress(game, 3)).join(" ")).toContain("Радмир");
  });

  it("remembers a drawing carried as a quest item", () => {
    const state = createInitialState();
    state.questItems.push("seal_sketch");
    expect(visibleSigns(state).map(({ id }) => id)).toContain("seal");
  });
});
