import type { SceneId } from "@/engine/types";

/**
 * The parts of the story, as the reader meets them. Each opens with a dark screen, a number and a name.
 * The number counts only what this reading has passed, so nothing tells how many there are.
 * Parts with one `part` stand for one another: a reading goes through one of them.
 * The names are headings and phrases the book already has.
 */
type Episode = { part: string; title: string };

const at = (part: string, title: string, ...scenes: SceneId[]): Array<[SceneId, Episode]> =>
  scenes.map((id) => [id, { part, title }]);

export const EPISODES: ReadonlyMap<SceneId, Episode> = new Map([
  ...at("news", "Вестта", "prologue"),
  ...at("trail", "По следите на пленниците", "a_arrival"),
  ...at("trail", "Следата на предателя", "b_arrival"),
  ...at("trail", "Под каменния мост", "c_arrival"),
  ...at("armoury", "В старата оръжейна", "c1b_armory", "c3b_armory"),
  ...at("kilns", "При пещите", "kilns", "a3b_kilns", "b1a_cell", "b2b_cell", "c2c_cell"),
  ...at("road", "Край реката", "kilns_path"),
  ...at("road", "Под платнището", "kilns_boat"),
  ...at("road", "Пътят на конвоя", "land_high", "land_low", "cell_land_ride", "cell_land_late"),
  ...at("ambush", "Мястото на засадата", "path_plan", "path_plan_early"),
  ...at("ambush", "Засадата на борда", "boat_ambush", "boat_captive_ambush"),
  ...at("ambush", "Отворената клетка", "brenor_talk"),
  ...at("seat", "Към седалището", "seat_road"),
  ...at("rite", "Тъмното небе", "rite"),
  ...at("after", "След часа", "finale_stance"),
]);
