import { describe, expect, it } from "vitest";
import { buildRecap } from "./recap";
import { createInitialState } from "./state";

function recap(visited: string[], flags: string[] = []) {
  const paragraphs = buildRecap({ ...createInitialState(), visited, flags });
  expect(paragraphs.length).toBeLessThanOrEqual(4);
  expect(paragraphs.join(" ")).not.toMatch(/[{}]/);
  return paragraphs.join(" ");
}

describe("recap", () => {
  it("waits until the reader has heard the messenger", () => {
    expect(buildRecap(createInitialState())).toEqual([]);
    expect(recap(["prologue", "prologue_equipment"])).toContain("във Варден");
  });

  it("does not anticipate the cargo or name the sergeant before the shore", () => {
    expect(recap(["kilns"])).not.toContain("ковчег");
    expect(recap(["kilns_watch"])).toContain("ковчег");
    expect(recap(["kilns_path", "path_plan"])).not.toContain("Алден");
    expect(recap(["bank_after"], ["met_alden"])).toContain("Алден");
  });

  it("distinguishes the gate and the side entry and remembers only the chosen answer", () => {
    const gate = recap(["seat_entry"], ["brenor_freed", "gate_road", "know_father"]);
    expect(gate).toContain("арката");
    expect(gate).toContain("баща ти");
    expect(gate).not.toContain("отвара");
    const goat = recap(["seat_entry"], ["brenor_freed", "goat_path", "know_draught"]);
    expect(goat).toContain("котлето");
    expect(goat).toContain("отвара");
    expect(goat).not.toContain("баща ти");
  });

  it("distinguishes visiting Brenor from freeing him and hearing from seeing the refusal", () => {
    const route = ["bank_after", "seat_entry", "brenor_cell", "rite", "rite_refuse_scene"];
    const flags = ["brenor_inside", "brenor_reached", "know_draught", "brenor_refused"];
    expect(recap(route, flags)).toContain("Изпод решетката");
    expect(recap([...route, "finale_end"], [...flags, "vael_spared"])).toContain("стъпала сам");
    expect(recap(["seat_entry", "rite"], ["brenor_freed", "brenor_refused"])).toContain("изля отварата");
  });

  it("remembers the night fight and tells leaving from being pulled out", () => {
    expect(recap(["seat_entry", "edrian", "edrian_left"], ["edran_wounded"])).toContain("Рани го");
    expect(recap(["seat_entry", "edrian", "edrian_left"], [])).not.toContain("Рани го");
    expect(recap(["finale_end"], ["spirit_kept"])).toContain("Отдръпна се от пътя");
    expect(recap(["vael", "finale_end"], ["spirit_kept"])).toContain("Издърпаха те");
  });

  it("records the witnessed outcome instead of keeping the old prison status", () => {
    expect(recap(["finale_end"], ["vael_killed", "brenor_inside", "edran_cut"])).toContain("Никой не бе стигнал до него");
    expect(recap(["finale_end"], ["spirit_kept", "brenor_inside", "edran_cut", "rite_open"])).toContain("Насила му бяха дали да пие");
  });
});
