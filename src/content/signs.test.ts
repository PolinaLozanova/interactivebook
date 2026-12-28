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

  const noteOf = (id: string, visited: string[], flags: string[] = []) =>
    visiblePeople({ ...createInitialState(), visited, flags }).find((person) => person.id === id)?.note ?? "";

  it("tells Orven's death only as this route learned it", () => {
    expect(noteOf("orven", ["kilns", "kilns_watch"])).not.toContain("прободе");
    expect(noteOf("orven", ["cell_question", "cell_murder"])).toContain("Малек го прободе");
    expect(noteOf("orven", ["kilns_boat"])).toContain("на рампата");
    expect(noteOf("orven", ["kilns_path"])).not.toContain("Малек");
    expect(noteOf("orven", ["land_marten"])).toContain("Началникът го намери");
    expect(noteOf("orven", ["cell_murder", "land_marten"])).not.toContain("Началникът");
    expect(noteOf("orven", ["b1a_capture"])).toContain("брат");
    expect(noteOf("orven", ["b2_sevar"])).not.toContain("брат");
  });

  it("follows Malek without announcing his death early", () => {
    const visited = ["cell_question", "cell_murder", "cell_fight_check", "cell_fight_win"];
    const game = { ...createInitialState(), visited, flags: ["malek_dead"] };
    const malek = (count: number) => visiblePeople(journalProgress(game, count)).find(({ id }) => id === "malek")?.note;
    expect(malek(1)).not.toContain("уби");
    expect(malek(2)).toContain("След разпита уби Орвен");
    expect(malek(2)).not.toContain("падна");
    expect(malek(4)).toContain("падна от собствения си нож");
    expect(noteOf("malek", ["cell_question", "cell_murder", "cell_gear", "cell_leave"])).toContain("препусна");
    const unnamed = visiblePeople({ ...createInitialState(), visited: ["kilns_boat"] }).find(({ id }) => id === "malek");
    expect(unnamed?.label).toBe("Мъжът без два пръста");
    expect(unnamed?.note).toContain("Прободе Орвен на рампата");
    expect(unnamed?.note).not.toContain("Малек");
  });

  it("keeps every fate hidden until the ending is open", () => {
    const flags = ["brenor_inside", "rite_failed", "vael_killed"];
    const visited = ["seat_entry", "rite", "finale_stance", "finale_end"];
    const game = { ...createInitialState(), visited, flags };
    const before = visiblePeople(journalProgress(game, 3)).map(({ note }) => note).join(" ");
    expect(before).not.toMatch(/Насила|Уби го|измъкна от двора/);
    const after = visiblePeople(journalProgress(game, 4)).map(({ note }) => note).join(" ");
    expect(after).toMatch(/Насила му дадоха.+измъкна от двора.+Уби го/);
  });

  it.each([
    [["brenor_freed"], "дочака при портата"],
    [["brenor_freed", "brenor_refused"], "Отказа чашата пред всички"],
    [["brenor_inside", "brenor_refused"], "сам се изкачи"],
    [["brenor_inside", "seal_delayed"], "Никой не стигна до него"],
    [["brenor_inside", "edran_cut"], "Никой не стигна до него"],
    [["brenor_inside", "edran_cut", "rite_open"], "Помни само"],
    [["brenor_inside", "rite_failed"], "не е продумал"],
  ])("records Brenor at the end with %j", (flags, expected) => {
    expect(noteOf("brenor", ["rite", "finale_end"], flags)).toContain(expected);
  });

  it.each([
    [["vael_killed", "vael_human"], "преди да получи силата"],
    [["vael_killed"], "угасна с него"],
    [["vael_spared", "vael_human"], "Остави го жив"],
    [["spirit_kept"], "Измъкна се със силата"],
  ])("records Vael at the end with %j", (flags, expected) => {
    expect(noteOf("vael", ["finale_stance", "finale_end"], flags)).toContain(expected);
  });

  it("records what became of the priest", () => {
    const night = ["seat_entry", "edrian_down", "rite"];
    expect(noteOf("gloves", night, ["edran_cut", "seal_delayed"])).toContain("в нощта преди обреда");
    expect(noteOf("gloves", ["rite", "rite_cut"], ["edran_cut"])).toContain("Повали го до ковчега");
    expect(noteOf("gloves", ["rite", "rite_cut"], ["edran_cut", "rite_open"])).toContain("вече се беше отворил");
    expect(noteOf("gloves", ["rite", "finale_stance"], ["rite_failed"])).toContain("Остана при ковчега");
  });

  it("tells Deren's death only where the reader has heard it", () => {
    expect(noteOf("deren", ["a2_slit", "kilns"])).not.toContain("мъртъв");
    expect(noteOf("deren", ["a2_slit", "bank_after"])).toContain("намерили мъртъв");
    expect(noteOf("deren", ["a2_slit", "land_marten"])).toContain("намерили мъртъв");
    expect(noteOf("deren", ["a2_slit", "deren_quiet", "bank_after"], ["deren_with"])).not.toContain("мъртъв");
  });
});
