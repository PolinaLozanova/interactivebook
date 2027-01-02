import type { GameState } from "./types";

// Scene effects are applied on entry, sometimes pages before their explanation.
const sources: Record<string, string[]> = {
  brenor_freed: ["land_partial", "land_rescue", "land_rescue_rear"],
  brenor_reached: ["brenor_cell"],
  brenor_refused: ["rite_refuse_scene"],
  know_draught: ["brenor_draught", "brenor_cell"],
  know_father: ["brenor_father"],
  saw_seal: ["c2c_near", "boat_search_ok", "ambush_coffin_ok", "path_boarded"],
  alden_seal: ["bank_after"],
  order_known: ["seat_record_scene"],
  witnessed_ramp: ["kilns_path", "kilns_boat"],
  deren_with: ["deren_quiet", "deren_loud"],
  malek_dead: ["cell_fight_win"],
  edran_wounded: ["edrian_left"],
  edran_cut: ["edrian_down", "rite_cut"],
};

export function journalProgress(state: GameState, readCount: number): GameState {
  const lastDecision = state.decisions.at(-1);
  const committed = lastDecision ? state.visited.lastIndexOf(lastDecision.sceneId) + 1 : 0;
  const visited = state.visited.slice(0, Math.max(committed, readCount));
  return {
    ...state,
    visited,
    flags: state.flags.filter((flag) =>
      !sources[flag] || sources[flag].some((id) => visited.includes(id))),
  };
}
