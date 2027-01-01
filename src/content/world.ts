import type { Cue } from "@/engine/beats";

/**
 * The map of the phone story. Everything lies in fog until the reader has been there.
 *
 * The drawing keeps to what the book says: the mill is south of the post, the hut is on the forest
 * road from the post to the kilns, the fortress lies much farther off than those four from one
 * another, and the seat of the Order is days away down the river. The book names no figures, so the
 * map shows none either, and a road through unknown land stays in the fog.
 */
export const WORLD_IDS = ["fortress", "post", "hut", "mill", "kilns", "boat", "riverside", "land", "bank", "seat"] as const;
export type WorldId = (typeof WORLD_IDS)[number];

export type Point = readonly [x: number, y: number];

type Place = {
  title: string;
  /** Percent of the drawing. */
  at: Point;
  /** How much of the land around it is seen, in percent of the width. */
  sight: number;
  /** Where the name stands when the whole land is seen and the places lie close together. */
  side: "up" | "down" | "left";
};

export const WORLD: Record<WorldId, Place> = {
  fortress: { title: "Крепостта {varden}", at: [15, 88], sight: 19, side: "up" },
  post: { title: "Северният пост", at: [28, 15], sight: 14, side: "up" },
  hut: { title: "Ловната хижа", at: [54.5, 12], sight: 10, side: "up" },
  mill: { title: "Старата мелница", at: [37, 37], sight: 14, side: "left" },
  kilns: { title: "Въглищарските пещи", at: [59, 26.5], sight: 12, side: "up" },
  boat: { title: "Лодката", at: [67, 32], sight: 9, side: "left" },
  riverside: { title: "Пътеката край реката", at: [75, 42], sight: 9, side: "down" },
  land: { title: "Пътят на конвоя", at: [82, 28], sight: 10, side: "down" },
  bank: { title: "Речният бряг", at: [73, 57], sight: 10, side: "left" },
  seat: { title: "Седалището", at: [87.5, 83], sight: 16, side: "up" },
};

/** The way between two neighbours. The land beside it clears as it is walked. */
export const TRAILS: Partial<Record<`${WorldId}-${WorldId}`, readonly Point[]>> = {
  "hut-kilns": [[52, 15], [48.5, 15.5], [49.5, 19], [53, 22.5], [56, 24.5]],
  "post-kilns": [[33, 16.5], [40, 14], [46, 15.5], [49.5, 19], [53, 22.5], [56, 24.5]],
  "mill-kilns": [[37, 42], [42, 46], [48, 48], [54, 44], [60, 39.5], [62, 35], [60.5, 31]],
  "kilns-boat": [[61, 30.5], [64, 31]],
  "kilns-riverside": [[62, 30.5], [67, 31], [71.5, 35.5], [73, 39.5]],
  "kilns-land": [[65, 27], [72, 25], [78, 26]],
  "boat-bank": [[71.5, 35.5], [73, 40], [76, 45], [71.5, 49.5], [68, 53]],
  "riverside-bank": [[76, 45], [71.5, 49.5], [68, 53]],
};

/** The sentence with which a place comes into sight. */
export const ARRIVALS: Partial<Record<string, ReadonlyArray<readonly [start: string, place: WorldId]>>> = {
  prologue: [["", "fortress"]],
  a_arrival: [["Едва когато стигаш до билото", "hut"]],
  b_arrival: [["Старата мелница е южно", "mill"]],
  c_arrival: [["Стигаш дотам", "post"]],
  kilns: [["", "kilns"]],
  a3b_kilns: [["През процепите на вратата", "kilns"]],
  b1a_cell: [["През процепите на вратата", "kilns"]],
  b2b_cell: [["През процепите на вратата", "kilns"]],
  c2c_cell: [["През процепите на вратата", "kilns"]],
  kilns_boat: [["", "boat"]],
  kilns_path: [["", "riverside"]],
  land_high: [["", "land"]],
  land_low: [["", "land"]],
  cell_land_ride: [["", "land"]],
  bank_after: [["", "bank"]],
  seat_entry: [["", "seat"]],
};

/** An arrival also begins a beat, so that the place is not told before it is seen. */
export function arrivalCues(sceneId: string): readonly Cue[] {
  return (ARRIVALS[sceneId] ?? []).filter(([start]) => start).map(([start, place]) => [start, place] as const);
}

/**
 * The first decision is made from the fortress with nothing else in sight. The three answers are
 * lights in the fog over the fortress, in percent of the drawing; they do not mark where the places are.
 */
export const DEPARTURE: Record<string, Record<string, { x: number; y: number }>> = {
  prologue_equipment: {
    choose_c: { x: 13, y: 68.5 },
    choose_a: { x: 24, y: 66 },
    choose_b: { x: 32, y: 73.5 },
  },
};
