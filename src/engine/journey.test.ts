import { describe, expect, it } from "vitest";
import { createInitialState } from "./state";
import { journeyStops } from "./journey";

const path = (...visited: string[]) => ({ ...createInitialState(), visited });
const ids = (visited: string[], count = visited.length) => journeyStops(path(...visited), count).map((stop) => stop.id);

describe("Изминатият път", () => {
  it("does not reveal preloaded arrivals before their prose is read", () => {
    expect(ids(["prologue", "prologue_equipment", "a_arrival", "a1", "kilns"], 2)).toEqual(["fortress"]);
    expect(ids(["prologue", "prologue_equipment", "a_arrival", "a1", "kilns"], 3)).toEqual(["fortress", "hut"]);
    expect(journeyStops({ ...createInitialState(), selectedRoute: "b" }, 0)).toEqual([]);
  });

  it("preserves independent route histories without inferring other locations", () => {
    expect(ids(["prologue", "b_arrival", "b1a_cell", "cell_land_ride", "seat_road", "seat_entry"])).toEqual(["fortress", "mill", "kilns", "land", "seat"]);
    expect(ids(["prologue", "c_arrival", "kilns", "kilns_path", "path_pace", "path_boarded", "bank_after", "seat_road"])).toEqual(["fortress", "post", "kilns", "riverside", "boat", "bank"]);
    expect(ids(["prologue", "a_arrival", "kilns", "kilns_boat", "boat_day", "boat_captive_ambush", "seat_entry"])).toEqual(["fortress", "hut", "kilns", "boat", "bank", "seat"]);
  });

  it("deduplicates evidence for the same place and does not change state", () => {
    const state = path("prologue", "b_arrival", "b2b_cell", "kilns", "kilns_path", "path_pace", "path_blade", "bank_after");
    const original = JSON.stringify(state);
    expect(journeyStops(state, state.visited.length).map((stop) => stop.id)).toEqual(["fortress", "mill", "kilns", "riverside", "bank"]);
    expect(JSON.stringify(state)).toEqual(original);
  });

  it("keeps places earned by decisions when readers revisit earlier pages", () => {
    const state = { ...path("prologue", "c_arrival", "kilns", "kilns_path", "seat_entry"), decisions: [{ sceneId: "kilns", choiceId: "follow" }] };
    expect(journeyStops(state, 1).map((stop) => stop.id)).toEqual(["fortress", "post", "kilns"]);
  });
});
