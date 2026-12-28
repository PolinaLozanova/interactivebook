import { describe, expect, it } from "vitest";
import { applyCast } from "@/content/cast";
import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { resolveParagraphs } from "@/content/finale";
import { visiblePeople, visibleSigns } from "@/content/signs";
import { choicesForScene } from "./c1a_choices";
import { diaryChapters, diarySummary } from "./diary";
import { reduce } from "./game";
import { buildStream, isBookEnding, revealLinearContinuations } from "./reading";
import { buildRecap } from "./recap";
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
  ["Ilina, convoy, Vael escapes past the troop outside", { pack: PACK, want: ["choose_b", "b1", "b1b_follow_cart", "kilns_low_building", "land_slope", "land_kit_skip_high", "land_wait", "land_rear", "ask_board", "land_goat", "seat_straight", "rite_strike", "finale_retreat"], duel: at("rite_edrian", "retreat") }],
  ["mill, captive, early escape, boat, seal", { pack: PACK, want: ["choose_b", "b2", "b2b_capture", "cell_early", "kilns_boat", "boat_hide", "ambush_malek", "seat_seal", "rite_strike", "finale_spare", "coffin_leave"] }],
  ["post, courier's horse, alone against the convoy", { pack: PACK, want: ["choose_c", "c2", "c2a", "c2a_horse", "kilns_low_building", "land_road", "land_kit_skip_low", "land_alone", "seat_record", "rite_brazier", "finale_spare", "coffin_open"], luck: "bad" }],
  ["armoury with Alden, wedge, coffin on the boat", { pack: PACK, want: ["choose_c", "c3", "c3b", "kilns_watch", "kilns_boat", "boat_wedge", "boat_held_hide", "ambush_wedge", "seat_brenor", "rite_strike", "finale_kill", "coffin_leave"] }],
  ["Deren in the smoke, the ring, the ditch", { pack: PACK, want: ["choose_a", "a2", "a2_listen", "kilns_watch", "kilns_deren", "deren_smoke", "path_edge_stay", "path_rush", "path_ring_take", "path_ring_show", "path_ring_tell", "ambush_board", "path_water_ditch", "seat_straight", "rite_flare", "finale_kill", "coffin_open"] }],
  ["ford, captive, caught on the boat", { pack: PACK, want: ["choose_a", "a3", "a3b", "cell_early", "kilns_boat", "boat_search", "seat_straight", "rite_strike", "finale_face"], luck: "bad", duel: at("rite_edrian", "late") }],
  ["the ledge", { pack: PACK, want: ["choose_a", "a3", "a3a", "kilns_watch", "kilns_path", "path_edge_down"] }],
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
  "Ilina, convoy, Vael escapes past the troop outside": { scenes: ["land_marten", "rite_left"], has: ["Не знам кой го е направил", "Праща осмина след тях", "И коня ти намерихме"], not: ["вдигат решетката", "Видях го. Искаше да тръгне"] },
  "mill, captive, early escape, boat, seal": { scenes: ["cell_yard", "ambush_malek_scene", "seat_seal_done"], has: ["Печатът ги е забавил", "сам е поискал да го затворят"], not: ["Видях го отблизо"] },
  "post, courier's horse, alone against the convoy": { scenes: ["c2a_horse", "land_fail"], has: ["— Синът му.", "Не ме будете"], not: ["Алден"] },
  "armoury with Alden, wedge, coffin on the boat": { scenes: ["c3b_armory", "boat_held", "ambush_coffin_ok", "brenor_cell"], has: ["Сержантът е Алден, когото остави", "Резето още е вдигнато"], not: ["казваш и вдигаш резето"] },
  "Deren in the smoke, the ring, the ditch": { scenes: ["deren_loud", "path_meet_ring", "path_ditch_out"], has: ["Дерен влиза във Варден с теб", "Видях го отблизо"], not: ["мъртъв човек с подут глезен"] },
  "ford, captive, caught on the boat": { scenes: ["a3b_kilns", "boat_captive_ambush"], has: ["капакът се отвори преди последния ти удар"], not: ["Алден", "Илина те вижда"] },
  "the ledge": { scenes: ["path_fall"], has: ["се рони", "Камъкът поддава"], not: ["Ваел пада"] },
  "death in the night duel": { scenes: ["edrian_death"], has: ["Бренор те вика да се върнеш"], not: ["Ваел"] },
  "death before Vael": { scenes: ["rite_left", "vael_death"], has: ["Тук съм, момче"], not: ["Наведнъж"] },
};

/** A seeded reader who picks anything on offer: no dead ends, no page told twice, no raw name keys. */
function wander(seed: number, look: (state: GameState) => void = () => {}) {
  let value = seed;
  const random = () => (value = (value * 1664525 + 1013904223) % 4294967296) / 4294967296;
  let state = revealLinearContinuations(createInitialState());
  for (let i = 0; i < 14; i += 1) {
    state = reduce(state, { type: "draft", itemId: CATALOG[Math.floor(random() * CATALOG.length)]!.id, delta: 1 });
  }
  state = reduce(state, { type: "confirmLoadout" });
  for (let step = 0; step < 900 && !isBookEnding(state); step += 1) {
    const before = state;
    look(state);
    if (state.encounter && state.encounter.phase !== "combat") state = reduce(state, { type: "encounterReveal" });
    if (state !== before) continue;
    if (state.encounter?.phase === "combat") {
      if (random() < 0.06) state = reduce(state, { type: "encounterRetreat" });
      if (state !== before) continue;
      for (const action of [
        { type: "encounterDeren", random }, { type: "encounterBegin" }, { type: "encounterAdvance" },
        { type: "encounterSelect", guardId: "g1" }, { type: "encounterSelect", guardId: "g2" }, { type: "encounterResolve", random },
      ] as const) state = reduce(state, action);
    } else {
      state = reduce(state, { type: "storyCheck", sceneId: state.sceneId, random });
      if (state !== before) continue;
      const open = choicesForScene(state, state.sceneId)
        .map((choice) => reduce(state, { type: "choose", choiceId: choice.id })).filter((next) => next !== state);
      state = open.length ? open[Math.floor(random() * open.length)]! : reduce(state, { type: "advance" });
    }
    if (state === before) break;
  }
  return state;
}

describe("wandering readers", () => {
  it("always reach a last page and never read one twice", () => {
    for (let seed = 1; seed <= 250; seed += 1) {
      const state = wander(seed * 7919);
      const route = `${seed}: ${state.decisions.map((entry) => entry.choiceId).join(" ")} @ ${state.sceneId}`;
      expect(isBookEnding(state) || state.health <= 0, route).toBe(true);
      const told = buildStream(state).flatMap((block) => block.kind === "paragraph" ? [applyCast(block.text)] : []);
      expect(told.join("\n"), route).not.toMatch(/\{[a-z_]+\}|undefined|NaN/);
      const long = told.filter((text) => text.length > 60);
      expect(new Set(long).size, route).toBe(long.length);
    }
  });
});

describe("the journal", () => {
  const NAMES = ["Илина", "Дерен", "Алден", "Орвен", "Севар", "Малек", "Едран", "Ваел", "Радмир", "Тарен", "Мерик"];
  it("never names anyone the reader has not read about, nor tells an unwalked road as lived", () => {
    for (let seed = 1; seed <= 90; seed += 1) {
      let last = "";
      const check = (state: GameState) => {
        if (last === state.sceneId) return;
        last = state.sceneId;
        const read = buildStream(state).map((block) => "text" in block ? applyCast(String(block.text)) : "").join("\n")
          + state.decisions.map((entry) => entry.sceneId).flatMap((id) => (SCENE_BY_ID[id]?.choices ?? []).map((choice) => applyCast(choice.label))).join("\n");
        const paths = diaryChapters(state).flatMap((chapter) => chapter.entries).flatMap((entry) =>
          entry.paths.map((path) => ({ ...path, scene: entry.sceneId })));
        const pages = [
          ...visiblePeople(state).flatMap((note) => [note.label, note.note]),
          ...visibleSigns(state).flatMap((note) => [note.label, note.note]),
          ...buildRecap(state), ...paths.map((path) => path.label),
        ].join("\n");
        const route = `${seed}: ${state.decisions.map((entry) => entry.choiceId).join(" ")} @ ${state.sceneId}`;
        for (const name of NAMES) if (pages.includes(name)) expect(read.includes(name), `${name} | ${route}`).toBe(true);
        for (const path of paths.filter((item) => !item.chosen)) {
          const choice = SCENE_BY_ID[path.scene]!.choices!.find((item) => item.id === path.id)!;
          expect(path.label, route).toBe(diarySummary({ ...choice, diary: undefined }));
        }
      };
      check(wander(seed * 7919, check));
    }
  }, 30_000);
});

describe("fifth round of readers", () => {
  it("keeps the commander's news, the captive's face and the visit in the cell", () => {
    const told = (id: string, visited: string[], flags: string[] = []) =>
      resolveParagraphs(SCENE_BY_ID[id]!, { ...createInitialState(), visited, flags }).map(applyCast).join("\n");
    expect(told("land_marten", ["c1b_escape"])).toContain("Двамата носеха третия, с шина на крака");
    expect(told("land_marten", ["c3b_armory"])).toContain("сержант Алден");
    expect(told("land_marten", ["a1"])).not.toContain("Алден");
    expect(told("rite", ["boat_captive"])).toContain("Познава те от лодката");
    expect(told("rite", ["boat_captive", "edrian_left"])).not.toContain("Познава те от лодката");
    expect(told("rite", [])).not.toContain("Познава те от лодката");
    expect(told("edrian", ["boat_captive"])).toContain("Още не си ми отговорил кой те прати");
    expect(told("seat_road", [], ["brenor_freed", "gate_road"])).not.toContain("гребена");
    expect(told("seat_road", [], ["brenor_freed", "goat_path"])).toContain("От гребена оглеждате входовете");
    expect(told("path_ambush", [], ["deren_with"])).toContain("Дерен е седнал зад върбите");
    expect(told("kilns_watch", ["a2_slit"])).toContain("Обеща на Дерен");
    expect(told("kilns_watch", ["a2_listen"])).not.toContain("Дерен");
    const recap = buildRecap({ ...createInitialState(), visited: ["finale_end"], flags: ["brenor_inside", "brenor_reached", "edran_cut"] }).join(" ");
    expect(recap).toContain("Слезе при Бренор");
    expect(recap).not.toContain("през решетката");
  });
});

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
