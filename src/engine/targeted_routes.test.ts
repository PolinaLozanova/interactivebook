import { describe, expect, it } from "vitest";
import { applyCast } from "@/content/cast";
import { SCENE_BY_ID } from "@/content/scenes";
import { choicesForScene } from "./c1a_choices";
import { reduce } from "./game";
import { buildStream, isBookEnding, revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";
import type { GameState } from "./types";

/** Whole playthroughs, from the first page to the last, of routes no reader has walked yet. */
type Plan = {
  pack: string[];
  /** Preferred choices, in any order; the first one on offer is taken. */
  want: string[];
  /** Outcome of story rolls and duels. */
  luck?: "good" | "bad";
  duel?: (state: GameState) => "win" | "lose" | "retreat" | "late";
};

const WIN = [0.99, 0.01];
const LOSE = [0.01, 0.99];

function dice(faces: number[]) {
  let index = 0;
  return () => faces[index++ % faces.length]!;
}

export function walk(plan: Plan): { state: GameState; text: string; choices: string[] } {
  let state = revealLinearContinuations(createInitialState());
  for (const itemId of plan.pack) state = reduce(state, { type: "draft", itemId, delta: 1 });
  state = reduce(state, { type: "confirmLoadout" });
  const taken: string[] = [];
  for (let step = 0; step < 400; step += 1) {
    const encounter = state.encounter;
    if (encounter && encounter.phase !== "combat" && !encounter.aftermathRevealed) {
      state = reduce(state, { type: "encounterReveal" });
      continue;
    }
    if (encounter?.phase === "combat") {
      const mood = plan.duel?.(state) ?? "win";
      if (mood === "retreat") { state = reduce(state, { type: "encounterRetreat" }); continue; }
      const late = mood === "late" && !state.flags.includes("rite_open");
      const roll = late ? () => 0.4 : dice(mood === "lose" ? LOSE : WIN);
      const tries = [
        { type: "encounterDeren", random: () => 0.99 },
        { type: "encounterBegin" },
        { type: "encounterAdvance" },
        { type: "encounterSelect", guardId: "g1" },
        { type: "encounterSelect", guardId: "g2" },
        { type: "encounterResolve", random: roll },
      ] as const;
      const before = state;
      for (const action of tries) {
        const next = reduce(state, action);
        if (next !== state) { state = next; if (action.type === "encounterResolve") break; }
      }
      if (state === before) break;
      continue;
    }
    if (isBookEnding(state)) break;
    const scene = SCENE_BY_ID[state.sceneId]!;
    if (scene.check) {
      const next = reduce(state, { type: "storyCheck", sceneId: state.sceneId, random: () => plan.luck === "bad" ? 0.01 : 0.99 });
      if (next !== state) { state = next; continue; }
    }
    const open = choicesForScene(state, state.sceneId);
    const ordered = [...plan.want.map((id) => open.find((choice) => choice.id === id)).filter(Boolean), ...open];
    let moved = false;
    for (const choice of ordered) {
      const next = reduce(state, { type: "choose", choiceId: choice!.id });
      if (next !== state) { taken.push(choice!.id); state = next; moved = true; break; }
    }
    if (moved) continue;
    const next = reduce(state, { type: "advance" });
    if (next === state) break;
    state = next;
  }
  const text = buildStream(state).flatMap((block) => block.kind === "paragraph" ? [block.text] : []).join("\n");
  return { state, text: applyCast(text), choices: taken };
}

const PACK = ["herbal_kit", "smoke_vial", "fire_mix", "signal_flare", "steel_mirror", "lockpicks"];
const at = (id: string, outcome: "win" | "lose" | "retreat" | "late") => (state: GameState) =>
  state.encounter?.id === id ? outcome : "win" as const;

const ROUTES: Array<[string, Plan]> = [
  ["post, Alden, night victory, flare", { pack: PACK, want: ["choose_c", "c1", "c1b", "kilns_watch", "kilns_path", "path_edge_stay", "path_camp", "alden_tell", "plan_low", "ambush_shore", "seat_edrian", "rite_flare_night", "finale_kill", "coffin_leave"] }],
  ["Ilina, shore, the order, Vael spared", { pack: PACK, want: ["choose_b", "b1", "b1b_follow_cart", "kilns_watch", "kilns_path", "path_edge_stay", "path_camp", "plan_low", "ambush_shore", "seat_record", "rite_strike", "finale_spare", "coffin_leave"] }],
  ["Ilina, captive, river, fire at the ambush, refusal", { pack: PACK, want: ["choose_b", "b1", "b1a_capture", "cell_wait", "cell_truth", "cell_slip", "cell_recover", "cell_foot", "cell_river", "ambush_fire", "seat_brenor", "rite_refuse", "rite_finish", "finale_retreat"], duel: at("rite_edrian", "retreat") }],
  ["Deren companion, late kill, Vael with power", { pack: PACK, want: ["choose_a", "a2", "a2_slit", "kilns_watch", "kilns_deren", "deren_picks", "kilns_path", "path_edge_stay", "path_camp", "ambush_board", "seat_deren", "rite_mirror", "finale_face"], duel: at("rite_edrian", "late") }],
  ["mill, Sevar, convoy, night victory, mirror", { pack: PACK, want: ["choose_b", "b2", "b2a", "b2a_follow_cart", "kilns_low_building", "land_slope", "land_wait", "land_brenor", "ask_draught", "land_gate", "seat_edrian", "rite_mirror_night", "finale_spare", "coffin_leave"] }],
  ["mill, convoy, night victory, Brenor refuses", { pack: PACK, want: ["choose_b", "b3", "b3a", "kilns_low_building", "land_slope", "land_wait", "land_brenor", "ask_draught", "land_goat", "seat_edrian", "rite_refuse", "rite_stand_after", "finale_kill", "coffin_open"] }],
  ["post, captive in the armoury, land alone", { pack: PACK, want: ["choose_c", "c2", "c2b", "kilns_low_building", "land_road", "land_alone", "seat_seal", "rite_brazier", "finale_kill", "coffin_leave"] }],
  ["death in the night duel", { pack: PACK, want: ["choose_a", "a3", "a3a", "kilns_low_building", "land_slope", "land_wait", "land_brenor", "ask_father", "seat_edrian"], duel: at("edrian", "lose") }],
  ["death before Vael", { pack: PACK, want: ["choose_a", "a3", "a3a", "kilns_low_building", "land_slope", "land_wait", "land_brenor", "ask_father", "seat_straight", "rite_strike", "finale_face"], duel: (s) => s.encounter?.id === "vael" ? "lose" : s.encounter?.id === "rite_edrian" ? "retreat" : "win" }],
];

/** What each walk must have passed through, and what its last pages must and must not say. */
const EXPECT: Record<string, { scenes: string[]; has: string[]; not: string[] }> = {
  "post, Alden, night victory, flare": { scenes: ["path_shore", "edrian_down", "rite_signal", "rite_stand", "finale_coffin", "finale_end"], has: ["Стигнали са дотук по коловозите", "— Не — казва Алден", "сам е поискал да го затворят"], not: ["Не ме будете", "Той е пратил Радмир"] },
  "Ilina, shore, the order, Vael spared": { scenes: ["path_shore", "seat_record_scene", "rite_cut", "finale_coffin"], has: ["— Синът му.", "Видях го. Искаше да тръгне", "Треската не спада"], not: ["Не знам кой го е направил", "Бях на две крачки"] },
  "Ilina, captive, river, fire at the ambush, refusal": { scenes: ["cell_murder", "path_burned", "rite_left"], has: ["Косата ти мирише на дим", "Бях на две крачки", "Алден и хората му вече тичат натам", "Наведнъж"], not: ["изстискваш яката си"] },
  "Deren companion, late kill, Vael with power": { scenes: ["seat_side", "path_boarded"], has: ["Видях го отблизо", "капакът се отвори преди последния ти удар", "Дерен влиза във Варден с теб"], not: ["finale_coffin", "Дерен кърпи вратата"] },
  "mill, Sevar, convoy, night victory, mirror": { scenes: ["land_marten", "edrian_down", "rite_signal_quiet", "rite_stand"], has: ["И коня ти намерихме", "Бренор не казва нищо. Хваща другата ръка"], not: ["Илина те вижда", "Стигнали са дотук по коловозите"] },
  "mill, convoy, night victory, Brenor refuses": { scenes: ["rite_refuse_scene", "rite_stand", "finale_coffin"], has: ["излива отварата", "Мечовете се свеждат", "Не ме будете"], not: ["Едран се сгърчва"] },
  "post, captive in the armoury, land alone": { scenes: ["land_alone_check", "rite_fire", "rite_cut"], has: ["Той е пратил Радмир", "Толкова години се питах"], not: ["Стигнали са дотук по коловозите"] },
  "death in the night duel": { scenes: ["edrian_death"], has: ["Бренор те вика да се върнеш"], not: ["Ваел"] },
  "death before Vael": { scenes: ["rite_left", "vael_death"], has: ["Тук съм, момче"], not: ["Наведнъж"] },
};

describe("targeted routes", () => {
  it.each(ROUTES)("%s", (name, plan) => {
    const { state, text } = walk(plan);
    const wanted = EXPECT[name]!;
    expect(isBookEnding(state)).toBe(true);
    expect(state.visited).toEqual(expect.arrayContaining(wanted.scenes));
    for (const line of wanted.has) expect(text).toContain(line);
    for (const line of wanted.not) expect(text).not.toContain(line);
    // No scene is told twice and no name slips through unreplaced.
    expect(new Set(state.visited).size).toBe(state.visited.length);
    expect(text).not.toMatch(/\{[a-z_]+\}|undefined/);
  });
});
