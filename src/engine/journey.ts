import { applyCast } from "@/content/cast";
import { journalProgress } from "./journalProgress";
import type { GameState } from "./types";

const places = {
  fortress: { title: "Крепостта {varden}", note: "Оттук започна твоето пътуване.", cell: 0 },
  hut: { title: "Ловната хижа", note: "Стигна до малката дървена хижа в гората.", cell: 1 },
  mill: { title: "Старата мелница", note: "Пристигна при мелницата край реката.", cell: 2 },
  post: { title: "Северният пост", note: "Пристигна пред затворената порта на поста.", cell: 3 },
  kilns: { title: "Въглищарските пещи", note: "Достигна до ниските въглищарски пещи.", cell: 4 },
  boat: { title: "Лодката", note: "Беше на борда на лодката по реката.", cell: 5 },
  riverside: { title: "Пътеката край реката", note: "Продължи пеша по пътеката край водата.", cell: 6 },
  bank: { title: "Речният бряг", note: "След засадата се озова на брега.", cell: 6 },
  land: { title: "Пътят на конвоя", note: "Проследи следите на каруците по суша.", cell: 7 },
  seat: { title: "Седалището", note: "Влезе в седалището и видя вътрешния му двор.", cell: 8 },
} as const;

type PlaceId = keyof typeof places;
const anchors: Partial<Record<string, readonly PlaceId[]>> = {
  prologue: ["fortress"],
  a_arrival: ["hut"],
  b_arrival: ["mill"],
  c_arrival: ["post"],
  kilns: ["kilns"],
  a3b_kilns: ["kilns"],
  b1a_cell: ["kilns"],
  b2b_cell: ["kilns"],
  c2c_cell: ["kilns"],
  kilns_boat: ["boat"],
  boat_day: ["boat"],
  kilns_path: ["riverside"],
  path_pace: ["riverside"],
  path_blade: ["riverside"],
  path_boarded: ["boat"],
  boat_captive_ambush: ["boat", "bank"],
  path_ashore: ["bank"],
  path_shore: ["bank"],
  path_ditch_out: ["bank"],
  bank_after: ["bank"],
  land_high: ["land"],
  land_low: ["land"],
  cell_land_ride: ["land"],
  cell_blade: ["land"],
  seat_entry: ["seat"],
};

// Only completed/read scenes are evidence; selected routes and entry effects
// can be ahead of the actual prose. Never infer a place from them.
export function journeyStops(state: GameState, readCount: number) {
  const seen = new Set<PlaceId>();
  return journalProgress(state, readCount).visited.flatMap((sceneId) =>
    (anchors[sceneId] ?? []).flatMap((id) => {
      if (seen.has(id)) return [];
      seen.add(id);
      const { title, note, cell } = places[id];
      return [{ id, title: applyCast(title), note: applyCast(note), cell }];
    }),
  );
}
