import { readPrologue, rollOn } from "./prologue_fixture";
import { describe, expect, it } from "vitest";
import { availableBossActions, visibleBossActions, bossHelp, bossHerbalGain, bossAlert, bossStats, riteClock, riteRoundsLeft, RITE_WARN_ROUND, sealLockNote, vaelKind } from "@/content/bosses";
import type { BossItemId } from "@/content/bosses";
import { applyCast } from "@/content/cast";
import { resolveParagraphs } from "@/content/finale";
import { SCENE_BY_ID } from "@/content/scenes";
import { UI } from "@/content/ui";
import { choicesForScene } from "./c1a_choices";
import { reduce } from "./game";
import { attemptEnded, buildStream } from "./reading";
import { wordTokens } from "./words";
import { parseSave, serialize } from "./persistence";
import { withQuestProgress } from "./quest_progress";
import type { GameState } from "./types";

const PACK = [
  "herbal_kit",
  "antidote",
  "smoke_vial",
  "rope_hook",
  "lockpicks",
  "steel_mirror",
];

function start(): GameState {
  return readPrologue();
}

function pack(state: GameState): GameState {
  let next = state;
  for (const itemId of PACK) {
    next = reduce(next, { type: "draft", itemId, delta: 1 });
  }
  return reduce(next, { type: "confirmLoadout" });
}

function choose(state: GameState, choiceId: string, random = () => 0.9): GameState {
  return rollOn(reduce(state, { type: "choose", choiceId, random }));
}

function rollFail(state: GameState): GameState {
  return reduce(state, { type: "storyCheck", sceneId: state.sceneId, random: () => 0 });
}

function face(value: number): number {
  return value <= 1 ? 0 : 0.99;
}

function strike(
  state: GameState,
  kalian = 6,
  foe = 1,
  itemId?: BossItemId,
): GameState {
  const faces = [kalian, foe];
  let index = 0;
  return reduce(state, {
    type: "encounterResolve",
    itemId,
    random: () => face(faces[index++] ?? 6),
  });
}

function winBoss(state: GameState): GameState {
  let next = state;
  for (let round = 0; round < 12; round += 1) {
    if (next.encounter?.phase !== "combat") break;
    next = strike(next);
    if (next.encounter?.phase === "combat") {
      next = reduce(next, { type: "encounterAdvance" });
    }
  }
  return reduce(next, { type: "encounterReveal" });
}

function wordsOf(state: GameState): number {
  return buildStream(state)
    .filter((block) => block.kind === "paragraph" && "text" in block)
    .reduce((sum, block) => sum + wordTokens("text" in block ? block.text : "").length, 0);
}

function leaveRing(state: GameState): GameState {
  return state.sceneId === "path_ring" ? choose(state, "path_ring_skip") : state;
}

function leaveKit(state: GameState): GameState {
  if (state.sceneId !== "land_kit") return state;
  const skipped = choose(
    state,
    state.flags.includes("land_low") ? "land_kit_skip_low" : "land_kit_skip_high",
  );
  return choose(skipped, "land_keep");
}

function textOf(state: GameState): string {
  return buildStream(state)
    .filter((block) => block.kind === "paragraph" && "text" in block)
    .map((block) => ("text" in block ? block.text : ""))
    .join("\n");
}

function resolvedText(sceneId: string, state: GameState): string {
  return applyCast(resolveParagraphs(SCENE_BY_ID[sceneId]!, state).join("\n"));
}

describe("finale routes", () => {
  it.each([true, false])("reunites Deren after the boat, captured=%s", (captured) => {
    let state = pack(start());
    for (const id of ["choose_a", "a2", "a2_listen", "kilns_watch", "kilns_deren", "deren_picks", "kilns_boat"]) {
      state = choose(state, id);
    }
    expect(state.sceneId).toBe("boat_day");
    expect(textOf(state)).toContain("да те чака при тесния завой");
    state = captured ? rollFail(choose(state, "boat_search")) : choose(choose(state, "boat_hide"), "ambush_jump");
    expect(state.sceneId).toBe("seat_entry");
    expect(textOf(state)).toContain(captured ? "ти подсвирква Дерен" : "се задава Дерен");
    expect(state.visited.includes("bank_after")).toBe(!captured);
    state = choose(state, "seat_deren");
    expect(state.sceneId).toBe("rite");
    expect(textOf(state)).toContain("Чакай ме при нишата");
  });

  it("chooses the ambush before dawn after just one night in the hollow", () => {
    let state = pack(start());
    for (const id of ["choose_a", "a3", "a3a", "kilns_watch", "kilns_path", "path_edge_stay", "path_camp", "alden_tell"]) {
      state = choose(state, id);
    }
    expect(state.sceneId).toBe("path_plan");
    expect(textOf(state)).not.toContain("Представя се, ако");
    expect(textOf(state)).not.toContain("Към полунощ от реката");
    expect(textOf(choose(state, "plan_low"))).toContain("Към полунощ от реката");
  });

  it.each(["cell_recover", "cell_leave_gear"])("keeps the gate in sight after the walk from the cell with %s", (gear) => {
    let state = pack(start());
    for (const id of ["choose_b", "b2", "b2b_capture", "cell_wait", "cell_lie", "cell_slip", gear, "cell_foot", "cell_tracks"]) {
      state = choose(state, id);
    }
    expect(state.sceneId).toBe("seat_entry");
    const text = textOf(state);
    expect(text).toContain("се промъкваш покрай него и излизаш в двора");
    expect(text).toContain("От билото виждаш спуснатата решетка");
    expect(text).not.toContain("Хлябът свършва още преди да видиш стената");
    expect(text).toContain("Промъкваш се след нея");
    expect(text.includes("сваля къс меч от седлото")).toBe(gear === "cell_leave_gear");
    if (gear === "cell_leave_gear") {
      expect(text.indexOf("сваля къс меч от седлото")).toBeGreaterThan(text.indexOf("Качваш се при него"));
    }
  });

  it("keeps the missed wedge alternatives available when the pack is full", () => {
    let state = pack(start());
    for (const id of ["choose_a", "a3", "a3a", "kilns_watch", "kilns_boat"]) state = choose(state, id);
    const full = choose({ ...state, inventory: { herbal_kit: 8 } }, "boat_wedge");
    const skipped = choose(full, "pack_skip_find");
    expect(skipped.sceneId).toBe("boat_open");
    expect(choose(skipped, "boat_open_hide").flags).toContain("stayed_hidden");
    expect(choose(skipped, "boat_open_stern").flags).toContain("stern_ready");
    expect(choose(skipped, "boat_open_search").sceneId).toBe("boat_search_check");
  });

  it("ends the fight with Malek before the equipment room at low health", () => {
    let state = pack(start());
    for (const id of ["choose_c", "c2", "c2c", "cell_wait", "cell_silent", "cell_fight"]) state = choose(state, id);
    const end = rollFail({ ...state, health: 10 });
    expect(end.sceneId).toBe("cell_death");
    expect(end.visited).not.toContain("cell_gear");
    expect(end.health).toBe(0);
  });

  it("plays the riverside path from the start to a stopped rite", () => {
    let state = choose(pack(start()), "choose_a");
    expect(state.sceneId).toBe("a_arrival");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    expect(state.sceneId).toBe("kilns_choice");
    state = choose(state, "kilns_watch");
    expect(state.sceneId).toBe("kilns_watch");
    expect(textOf(state)).not.toContain("Дерен");
    state = choose(state, "kilns_path");
    expect(state.flags).toEqual(expect.arrayContaining(["witnessed_ramp", "heard_vael"]));
    expect(state.sceneId).toBe("path_edge");
    expect(state.health).toBe(24);
    expect(textOf(state)).toContain("прясно отчупен");
    expect(textOf(state)).toContain("се рони");
    expect(textOf(state)).not.toContain("Минавали са оттам");
    state = choose(state, "path_edge_stay");
    expect(state.sceneId).toBe("path_pace");
    expect(textOf(state)).toContain("Лодката вече се е скрила зад завоя");
    state = leaveRing(choose(state, "path_rush"));
    expect(state.sceneId).toBe("path_meet");
    state = choose(state, "alden_hide");
    state = choose(state, "plan_narrow");
    state = choose(state, "ambush_board");
    expect(state.sceneId).toBe("seat_entry");
    expect(textOf(state)).toContain("провериш дали е Бренор");
    expect(state.flags).toContain("met_alden");
    expect(textOf(state)).toContain("запечатан светец");
    expect(textOf(state)).not.toContain("лодката е била тежка");
    state = choose(state, "seat_straight");
    expect(state.sceneId).toBe("rite");
    state = choose(state, "rite_strike");
    expect(state.sceneId).toBe("rite_edrian");
    expect(state.encounter?.id).toBe("rite_edrian");
    expect(state.encounter?.bossAtRite).toBe(true);
    state = winBoss(state);
    expect(state.flags).toContain("edran_cut");
    expect(state.sceneId).toBe("finale_stance");
    expect(state.flags).toContain("vael_human");
    expect(choose(state, "finale_face").sceneId).toBe("finale_stance");
    expect(choose(state, "finale_retreat").sceneId).toBe("finale_stance");
    expect(textOf(state)).toContain("Камъкът не помръдва");
    expect(textOf(state)).not.toContain("Мечът още стига");
    state = choose(state, "finale_kill");
    expect(state.encounter?.id).toBe("vael");
    expect(state.encounter?.bossKind).toBe("vael_man");
    expect(state.encounter?.guards.g1.hp).toBe(12);
    state = choose(winBoss(state), "coffin_leave");
    expect(state.sceneId).toBe("finale_end");
    expect(state.flags).toContain("vael_killed");
    expect(state.flags).toContain("brenor_inside");
    expect(textOf(state)).not.toContain("Бренор наднича иззад стената");
    expect(textOf(state)).not.toContain("Бренор и войниците му едва се държат");
    expect(textOf(state)).toContain("Коленичиш до решетката");
    expect(textOf(state)).toContain("влезе в поста");
    expect(textOf(state)).toContain("Успял си да прекъснеш връзката, преди някой да слезе при него");
    expect(textOf(state)).not.toContain("Силата, която е успял да вземе, угасва с него");
    expect(textOf(state)).toContain("Ваел пада до ковчега");
    expect(textOf(state)).not.toContain("мъртвата му жена");
    const words = wordsOf(state);
    const scenes = new Set(
      buildStream(state).map((block) => block.sceneId),
    );
    expect(scenes.size, `path scenes ${scenes.size}, words ${words}, choices ${state.decisions.length}`).toBeGreaterThan(12);
    expect(words, `path words ${words}`).toBeGreaterThan(5500);
  });

  it("frees Brenor on the land route without the ramp or Vael's name", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    state = choose(state, "kilns_low_building");
    expect(state.sceneId).toBe("kilns_low_building");
    state = leaveKit(choose(state, "land_slope"));
    expect(state.sceneId).toBe("land_marten");
    expect(textOf(state)).not.toContain("светец");
    expect(textOf(state)).toContain("По следите до рампата личеше, че са натоварили нещо тежко.");
    expect(textOf(state)).not.toContain("гробницата под кулата");
    expect(textOf(state)).not.toContain("мъртвата му жена");
    expect(textOf(state)).not.toContain("Ваел");
    expect(textOf(state)).not.toContain("Пазител");
    expect(textOf(state)).not.toContain("Чу каквото трябваше да чуеш");
    state = choose(state, "land_wait");
    state = choose(state, "land_brenor");
    expect(state.flags).toContain("brenor_freed");
    expect(state.sceneId).toBe("brenor_talk");
    state = choose(state, "ask_father");
    expect(state.flags).toContain("know_father");
    expect(textOf(state)).toContain("липсваха два пръста");
    state = choose(state, "land_goat");
    expect(textOf(state)).toContain("докато те търсех из къщата");
    expect(textOf(state)).toContain("внимателно спуска резето");
    expect(textOf(state)).toContain("Оставяш го да пази и продължаваш сам.");
    expect(textOf(state)).not.toContain("Помогни на стареца");
    expect(textOf(state)).not.toContain("провериш дали е Бренор");
    expect(textOf(state)).not.toContain("Бренор е зад решетките.");
    state = choose(state, "seat_straight");
    state = choose(state, "rite_strike");
    state = winBoss(state);
    expect(textOf(state)).not.toContain("няма да може да те изнесе от кръга");
    expect(textOf(state)).not.toContain("Ако паднеш, няма кой да те изведе от кръга.");
    expect(textOf(state)).not.toContain("Мечът още стига");
    state = choose(state, "finale_kill");
    expect(state.encounter?.bossKind).toBe("vael_man");
    expect(state.encounter?.guards.g1.hp).toBe(12);
    state = choose(winBoss(state), "coffin_leave");
    expect(state.sceneId).toBe("finale_end");
    expect(state.flags).toContain("vael_killed");
    expect(textOf(state)).toContain("Да се прибираме");
    expect(textOf(state)).toContain("разчупва своя залък");
    expect(textOf(state)).toContain("мокра кърпа");
    expect(textOf(state)).toContain("На третия ден");
    expect(textOf(state)).toContain("Привечер на третия ден");
    expect(textOf(state)).not.toContain("Колоездач");
    expect(textOf(state)).not.toMatch(/На втория ден/);
    expect(textOf(state)).not.toContain("ако си го стигнал");
    expect(textOf(state)).not.toContain("ако си го взел");
    expect(textOf(state)).not.toContain("ако я носиш");
    expect(wordsOf(state), `land words ${wordsOf(state)}`).toBeGreaterThan(5000);
  });

  it("lets a captive skip the boat and still reach the rite", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3b");
    expect(state.sceneId).toBe("a3b_kilns");
    expect(state.inventory.smoke_vial ?? 0).toBe(0);
    state = choose(state, "cell_wait");
    expect(textOf(state)).toContain("Малек");
    expect(textOf(state)).not.toContain("Чу каквото трябваше да чуеш");
    state = choose(state, "cell_silent");
    state = choose(state, "cell_slip");
    state = choose(state, "cell_recover");
    expect(state.inventory.smoke_vial ?? 0).toBeGreaterThan(0);
    state = choose(state, "cell_foot");
    state = choose(state, "cell_river");
    expect(state.sceneId).toBe("path_meet");
    expect(state.flags).not.toContain("heard_vael");
    state = choose(state, "alden_tell");
    state = choose(state, "plan_low");
    state = choose(state, "ambush_board");
    state = choose(state, "seat_straight");
    state = choose(state, "rite_brazier");
    expect(state.flags).toContain("circle_scattered");
    expect(state.sceneId).toBe("rite_edrian");
    expect(state.encounter?.bossAtRite).toBe(true);
    state = winBoss(state);
    expect(state.sceneId).toBe("finale_stance");
    state = choose(state, "finale_kill");
    expect(state.encounter?.bossKind).toBe("vael_man");
    expect(bossStats({
      kind: "vael_spirit",
      flags: state.flags,
      round: 1,
    }).damage).toBe(2);
  });

  it("plays the capture on the boat through to the last page", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    state = choose(state, "kilns_watch");
    state = choose(state, "kilns_boat");
    expect(state.sceneId).toBe("boat_day");
    expect(state.flags).toContain("witnessed_ramp");
    expect(state.flags).toContain("heard_vael");
    state = choose(state, "boat_search");
    state = rollFail(state);
    expect(state.sceneId).toBe("seat_entry");
    expect(state.visited).toContain("boat_captive_ambush");
    expect(state.flags).toContain("discovered");
    expect(state.flags).toContain("brenor_inside");
    expect(state.flags).not.toContain("met_alden");
    expect(state.health).toBe(24);
    expect(state.inventory.herbal_kit ?? 0).toBe(1);
    expect(textOf(state)).toContain("Гробницата беше запечатана.");
    expect(textOf(state)).toContain("Бренор е зад решетките.");
    expect(state.visited).not.toContain("seat_road");
    expect(textOf(state)).not.toContain("Оставяш го да пази и продължаваш сам.");
    expect(textOf(state)).toContain("оставят там с раницата на гърба");
    expect(textOf(state)).toContain("търкаш въжето о острието");
    expect(textOf(state)).toContain("да оставят ковчега");
    state = choose(state, "seat_straight");
    state = choose(state, "rite_strike");
    expect(state.sceneId).toBe("rite_edrian");
    expect(state.health).toBe(24);
    state = choose(winBoss(state), "coffin_leave");
    expect(state.flags).toContain("edran_cut");
    expect(state.flags).not.toContain("rite_open");
    state = choose(state, "finale_kill");
    expect(state.encounter?.bossKind).toBe("vael_man");
    expect(state.flags).not.toContain("met_alden");
    expect(state.flags).not.toContain("deren_with");
    expect(state.health).toBe(24);
    state = choose(winBoss(state), "coffin_leave");
    expect(state.sceneId).toBe("finale_end");
    expect(state.flags).toContain("vael_killed");
    expect(textOf(state)).toContain("Успял си да прекъснеш връзката, преди някой да слезе при него");
  });

  it("plays the boat through the ambush to the last page", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    state = choose(state, "kilns_watch");
    state = choose(state, "kilns_boat");
    state = choose(state, "boat_hide");
    expect(state.sceneId).toBe("boat_ambush");
    state = choose(state, "ambush_jump");
    expect(state.sceneId).toBe("seat_entry");
    expect(state.visited).toContain("bank_after");
    expect(state.flags).toContain("met_alden");
    expect(state.flags).toContain("alden_seal");
    expect(textOf(state)).toContain("Затова Орденът влезе в поста.");
    state = choose(state, "seat_straight");
    state = choose(state, "rite_strike");
    state = winBoss(state);
    state = choose(state, "finale_kill");
    expect(state.encounter?.bossKind).toBe("vael_man");
    expect(state.encounter?.guards.g1.hp).toBe(12);
    state = choose(winBoss(state), "coffin_leave");
    expect(state.sceneId).toBe("finale_end");
    expect(textOf(state)).toContain("Успял си да прекъснеш връзката, преди някой да слезе при него");
  });

  it("plays the late land road after the cell through to the last page", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3b");
    expect(state.health).toBe(24);
    expect(state.inventory.herbal_kit ?? 0).toBe(0);
    state = choose(state, "cell_wait");
    state = choose(state, "cell_silent");
    expect(textOf(state)).toContain("Той няма да ти върне жена ти");
    state = choose(state, "cell_slip");
    state = choose(state, "cell_recover");
    expect(state.inventory.herbal_kit ?? 0).toBe(1);
    state = choose(state, "cell_foot");
    state = choose(state, "cell_tracks");
    expect(state.sceneId).toBe("seat_entry");
    expect(state.flags).toContain("captive_land");
    expect(state.flags).toContain("brenor_inside");
    expect(state.flags).not.toContain("heard_vael");
    expect(state.flags).not.toContain("met_alden");
    expect(state.health).toBe(24);
    expect(textOf(state)).toContain("Видях го да влиза. Беше жив");
    expect(textOf(state)).not.toContain("гробницата под кулата");
    state = choose(state, "seat_straight");
    state = choose(state, "rite_strike");
    state = winBoss(state);
    state = choose(state, "finale_kill");
    expect(state.encounter?.bossKind).toBe("vael_man");
    expect(state.health).toBe(24);
    state = choose(winBoss(state), "coffin_leave");
    expect(state.sceneId).toBe("finale_end");
    expect(textOf(state)).toContain("Успял си да прекъснеш връзката, преди някой да слезе при него");

    let wounded = choose(pack(start()), "choose_a");
    wounded = choose(wounded, "a3");
    wounded = choose(wounded, "a3b");
    wounded = choose(wounded, "cell_wait");
    wounded = choose(wounded, "cell_silent");
    wounded = choose(wounded, "cell_fight");
    wounded = rollFail(wounded);
    expect(wounded.health).toBe(14);
    wounded = choose(wounded, "cell_leave_gear");
    wounded = choose(wounded, "cell_foot");
    wounded = choose(wounded, "cell_tracks");
    expect(wounded.sceneId).toBe("seat_entry");
    expect(wounded.visited).toContain("cell_blade");
    expect(wounded.health).toBe(14);
    expect(wounded.inventory.herbal_kit ?? 0).toBe(0);
    expect(textOf(wounded)).toContain("къс меч");
    expect(textOf(wounded)).toContain("Раницата ти остана при пещите");
    let alden = choose(pack(start()), "choose_a");
    alden = choose(alden, "a3");
    alden = choose(alden, "a3b");
    alden = choose(alden, "cell_wait");
    alden = choose(alden, "cell_silent");
    alden = choose(alden, "cell_slip");
    alden = choose(alden, "cell_leave_gear");
    alden = choose(alden, "cell_foot");
    alden = choose(alden, "cell_river");
    expect(alden.sceneId).toBe("path_meet");
    expect(alden.visited).toContain("path_blade");
    expect(textOf(alden)).toContain("от пояса");
    expect(alden.inventory.smoke_vial ?? 0).toBe(0);
    expect(alden.flags).toContain("gear_confiscated");
  });

  it("shows the knife on the land road that never frees Brenor", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    state = choose(state, "kilns_low_building");
    state = leaveKit(choose(state, "land_slope"));
    state = choose(state, "land_alone");
    expect(state.sceneId).toBe("land_alone_check");
    expect(textOf(state)).toContain("зад предната каруца");
    const checkBlocks = buildStream(state).filter((block) => block.sceneId === state.sceneId);
    expect(checkBlocks.filter((block) => block.kind === "choices")).toHaveLength(1);
    expect(checkBlocks.some((block) => block.kind === "paragraph" && block.text === UI.storyRollPrompt)).toBe(false);
    state = rollFail(state);
    expect(state.flags).toContain("brenor_inside");
    expect(state.flags).not.toContain("brenor_freed");
    expect(state.flags).not.toContain("malek_dead");
    expect(state.sceneId).toBe("seat_entry");
    expect(textOf(state)).toContain("два липсващи пръста");
    expect(textOf(state)).not.toContain("светец");
    expect(textOf(state)).not.toContain("Ваел");
    state = choose(state, "seat_straight");
    expect(state.sceneId).toBe("rite");
    expect(textOf(state)).toContain("Тук лежи светецът");
  });

  it("keeps Deren's name off A2b until he says it, and locks the picks", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a2");
    state = choose(state, "a2_listen");
    expect(state.sceneId).toBe("kilns_choice");
    state = choose(state, "kilns_watch");
    const watch = textOf(state);
    expect(watch).toContain("Името му още не си чул");
    expect(watch).not.toContain("Дерен");
    const denied = choose(state, "deren_picks");
    expect(denied.sceneId).toBe("kilns_watch");
    state = { ...state, inventory: {} };
    const noTools = choose(state, "kilns_deren");
    expect(noTools.sceneId).toBe("kilns_deren");
    const locked = choose(noTools, "deren_picks");
    expect(locked.sceneId).toBe("kilns_deren");
    const freed = choose(noTools, "deren_chaos");
    expect(freed.flags).toContain("deren_with");
    expect(textOf(freed)).toContain("Дерен");
    const withDeren = choose(freed, "kilns_path");
    expect(withDeren.sceneId).toBe("path_edge");
    expect(textOf(withDeren)).toContain("прясно отчупен");
    expect(textOf(withDeren)).toContain("Минавали са оттам");
    const stayed = choose(withDeren, "path_edge_stay");
    expect(stayed.sceneId).toBe("path_pace");
    expect(leaveRing(choose(stayed, "path_rush")).sceneId).toBe("path_meet");
    expect(SCENE_BY_ID.kilns_deren?.choices?.some((entry) => entry.requires?.itemId === "lockpicks")).toBe(true);
  });

  it("kills Kalian on the broken edge without a die, then starts a new game", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    state = choose(state, "kilns_watch");
    state = choose(state, "kilns_path");
    expect(state.sceneId).toBe("path_edge");
    expect(state.health).toBe(24);
    expect(SCENE_BY_ID.path_edge?.check).toBeUndefined();
    state = choose(state, "path_edge_down");
    expect(state.sceneId).toBe("path_fall");
    expect(state.health).toBe(0);
    expect(state.encounter).toBeNull();
    expect(attemptEnded(state)).toBe(true);
    const again = reduce(state, { type: "newGame" });
    expect(again.health).toBe(24);
    expect(again.sceneId).not.toBe("path_fall");
    expect(again.flags).not.toContain("on_path");
  });
});

describe("Edrian and Vael", () => {
  it.each(["circle_scattered", "marten_signaled", "seal_delayed", "brenor_refused"])("stops the rite in full when Edran falls in time, with or without %s", (extra) => {
    for (const flags of [["edran_cut"], ["edran_cut", extra]]) {
      expect(vaelKind(flags)).toBe("vael_man");
      expect(vaelKind([...flags, "rite_open"])).toBe("vael_spirit");
    }
    expect(vaelKind([extra])).toBe("vael_spirit");
  });

  it.each([
    ["rite_strike", 14, "отбива удара ти"],
    ["rite_brazier", 14, "отбива удара ти"],
    ["rite_flare", 10, "врязва в рамото му"],
    ["rite_mirror", 10, "врязва в рамото му"],
    ["rite_fire", 10, "обгорената си ръка"],
  ])("weakens Edran only for a preparation the page shows (%s)", (id, hp, line) => {
    const seat = choose(pathToSeat(), "seat_straight");
    const stocked = { ...seat, inventory: { ...seat.inventory, fire_mix: 1, signal_flare: 1, steel_mirror: 1 } };
    const fight = choose(stocked, id);
    expect(fight.encounter?.guards.g1.hp).toBe(hp);
    expect(fight.encounter?.bossMaxHp).toBe(14);
    expect(fight.encounter?.bossEnraged).toBe(false);
    expect(resolvedText("rite_edrian", fight)).toContain(line);
    // The night wound stays and adds up, and never kills him before the fight.
    expect(choose({ ...stocked, edrianHp: 10 }, id).encounter?.guards.g1.hp).toBe(hp - 4);
    expect(choose({ ...stocked, edrianHp: 2 }, id).encounter?.guards.g1.hp).toBe(hp === 14 ? 2 : 1);
  });

  it("does not count the fire of the night duel twice", () => {
    const night = choose(pathToSeat(), "seat_edrian");
    const burned = reduce({ ...night, inventory: { ...night.inventory, fire_mix: 1 } }, { type: "encounterResolve", itemId: "fire_mix" });
    const left = reduce(burned, { type: "encounterRetreat" });
    expect(left.edrianHp).toBe(10);
    expect(left.inventory.fire_mix ?? 0).toBe(0);
    expect(choicesForScene(left, "rite").filter((choice) => choice.id === "rite_fire" && !choice.requires)).toHaveLength(0);
    expect(choose(left, "rite_strike").encounter?.guards.g1.hp).toBe(10);
  });

  it("tells the retreat from the rite and the wounds on both sides", () => {
    const fight = choose(choose(pathToSeat(), "seat_straight"), "rite_strike");
    const calm = reduce(fight, { type: "encounterRetreat" });
    expect(calm.visited.slice(-2)).toEqual(["rite_left", "finale_stance"]);
    expect(calm.flags).not.toContain("rite_hurt");
    expect(calm.flags).not.toContain("edran_bled");
    const traded = reduce(strike(reduce(strike(fight, 6, 1), { type: "encounterAdvance" }), 1, 6), { type: "encounterRetreat" });
    expect(resolvedText("rite_left", traded)).toMatch(/не стои здраво[^]*Притискаш раната/);
    const weak = reduce(strike({ ...fight, health: 9 }, 1, 6), { type: "encounterRetreat" });
    expect(weak.flags).toContain("rite_badly_hurt");
    expect(resolvedText("rite_left", weak)).toContain("Подпираш се на меча");
    expect(resolvedText("finale_stance", weak)).toContain("Ръката ти трепери");
  });

  it("explains Vael's escape and never gives him power over Varden's men", () => {
    const end = (...flags: string[]) => resolvedText("finale_end", { ...start(), flags: ["spirit_kept", "rite_failed", ...flags] });
    for (const troop of [["marten_signaled"], ["met_marten"], ["met_marten", "marten_signaled"]]) {
      expect(end(...troop).split("Праща осмина след тях")).toHaveLength(2);
      expect(end(...troop)).toContain("още вярват на Ваел");
      expect(end(...troop)).not.toContain("вдигат решетката");
    }
    expect(end()).toContain("Стражите там още са негови хора");
    expect(end()).not.toContain("Праща осмина");
    expect(resolvedText("finale_end", { ...start(), flags: ["vael_killed", "rite_open"] })).not.toMatch(/Праща осмина|вдигат решетката/);
  });

  it("closes Deren's story only as this route left it", () => {
    const end = (visited: string[], flags: string[]) => resolvedText("finale_end", { ...start(), visited, flags: ["vael_killed", "rite_open", ...flags] });
    expect(end([], ["deren_with"])).toContain("Дерен влиза във Варден с теб");
    expect(end(["a1b"], [])).toContain("Дерен кърпи вратата");
    expect(end(["a1c"], ["deren_dead"])).not.toContain("Дерен");
    expect(end(["a2_slit"], [])).not.toContain("Дерен");
    expect(end(["b1_ilina"], [])).not.toContain("Дерен");
  });

  it.each(["b1a_capture", "b1b_follow_cart"])("brings Ilina only the news Kalian has (%s)", (met) => {
    const end = (visited: string[], flags: string[]) => resolvedText("finale_end", { ...start(), visited, flags: ["vael_killed", "rite_open", ...flags] });
    expect(end([met, "cell_murder", "land_marten"], ["told_column"])).toContain("Бях на две крачки");
    expect(end([met], ["witnessed_ramp"])).toContain("Видях го. Искаше да тръгне");
    expect(end([met, "land_marten"], [])).toContain("Не знам кой го е направил");
    for (const [visited, flags] of [[["cell_murder", "land_marten"], ["told_column", "witnessed_ramp"]], [["land_marten"], ["witnessed_ramp"]], [["land_marten"], []]] as const) {
      expect(end([met, ...visited], [...flags]).split("Орвен е мъртъв")).toHaveLength(2);
    }
    expect(end([met], [])).not.toContain("Илина");
    expect(end(["b3_accounts", "land_marten"], [])).not.toContain("Илина");
  });

  it("puts Radmir's ring in the pack only once it is read", () => {
    const state = { ...start(), sceneId: "finale_end", visited: ["finale_stance", "finale_end"], flags: ["vael_killed", "rite_open"] };
    const at = SCENE_BY_ID.finale_end!;
    const page = resolveParagraphs(at, state).findIndex((text) => text.includes("По-малък е"));
    expect(withQuestProgress(state, { sceneId: "finale_end", blockId: `p:${page - 1}` }).questItems).not.toContain("radmir_ring");
    expect(withQuestProgress(state, { sceneId: "finale_end", blockId: `p:${page}` }).questItems).toContain("radmir_ring");
  });

  it.each([
    ["rite_already_cut", {}, false],
    ["rite_flare_night", { signal_flare: 1 }, true],
    ["rite_mirror_night", { steel_mirror: 1 }, true],
  ] as const)("gives Kalian the climax after a night victory without a new duel (%s)", (id, items, troop) => {
    const night = winBoss(choose(pathToSeat(), "seat_edrian"));
    expect(night.sceneId).toBe("rite");
    const ready = { ...night, inventory: { ...items } };
    const offered = choicesForScene(ready, "rite").map((choice) => choice.id);
    expect(offered).toEqual(expect.arrayContaining(["rite_already_cut", "rite_flare_night", "rite_mirror_night"]));
    expect(offered).not.toContain("rite_strike");
    expect(offered).not.toContain("rite_flare");
    const stood = choose(ready, id);
    expect(stood.visited).toContain("rite_stand");
    expect(stood.visited).not.toContain("rite_edrian");
    expect(stood.encounter).toBeNull();
    expect(stood.sceneId).toBe("finale_stance");
    expect(stood.flags).toContain("vael_human");
    expect(stood.flags.includes("marten_signaled")).toBe(troop);
    const text = resolvedText("rite_stand", stood);
    expect(text).toContain("Хващаш го за китката");
    expect(text.includes("под арката и се бият с хората от Варден")).toBe(troop);
    expect(text.includes("Двама от стражите те познават")).toBe(!troop);
    const stance = resolvedText("finale_stance", stood);
    expect(stance).toContain("Пускаш китката му");
    expect(stance).toContain("човекът, който спря обреда");
    expect(stance).not.toContain("Опитва се да го помести с две ръце");
    if (id !== "rite_already_cut") expect(choose({ ...night, inventory: {} }, id).sceneId).toBe("rite");
  });

  it("remembers the wounds of a won night only when there were any", () => {
    const fight = choose(pathToSeat(), "seat_edrian");
    const clean = winBoss(fight);
    expect(clean.flags).not.toContain("night_hurt");
    const bloody = winBoss(reduce(strike(fight, 1, 6), { type: "encounterAdvance" }));
    expect(bloody.flags).toContain("night_hurt");
    expect(resolvedText("edrian_down", bloody)).toContain("Притискаш раната с длан");
    expect(resolvedText("rite_stand", bloody)).toContain("Раната от снощи се е отворила");
    expect(resolvedText("rite_stand", clean)).not.toContain("Раната от снощи");
  });

  it("leads Brenor's refusal after a night victory to the coffin", () => {
    const night = winBoss(choose(pathToSeat(), "seat_edrian"));
    const ready = { ...night, flags: [...night.flags, "know_draught"] };
    const refused = choose(ready, "rite_refuse");
    expect(choicesForScene(refused, "rite_refuse_scene").map((choice) => choice.id)).toEqual(["rite_stand_after"]);
    const stood = choose(refused, "rite_stand_after");
    expect(stood.visited).toContain("rite_stand");
    expect(resolvedText("finale_stance", stood).split("Не е взел нищо.")).toHaveLength(2);
    expect(resolvedText("finale_stance", stood)).not.toContain("чака хората да си поемат дъх заедно");
  });

  it.each([
    ["ambush_shore", {}, "path_shore", "поне не трепериш като тях"],
    ["ambush_board", {}, "path_boarded", "изстискваш яката си"],
    ["ambush_fire", { fire_mix: 1 }, "path_burned", "Косата ти мирише на дим"],
  ] as const)("keeps the bank true to what Kalian did at the ambush (%s)", (id, items, scene, line) => {
    const at: GameState = { ...start(), sceneId: "path_ambush", visited: ["path_ambush"], flags: ["on_path"], inventory: { ...items } };
    const after = choose(at, id);
    expect(after.visited).toContain(scene);
    expect(after.visited).toContain("bank_after");
    const bank = resolvedText("bank_after", after);
    expect(bank).toContain(line);
    for (const other of ["поне не трепериш като тях", "изстискваш яката си", "Косата ти мирише на дим"]) {
      expect(bank.includes(other)).toBe(other === line);
    }
    expect(bank).toContain("Под кулата имаше запечатан светец");
    expect(after.flags.includes("saw_seal")).toBe(id === "ambush_board");
    expect(bank.includes("Видях го отблизо")).toBe(id === "ambush_board");
  });

  it("lets Alden object and leaves the coffin to Kalian", () => {
    const at = (...flags: string[]) => ({ ...start(), sceneId: "finale_coffin", visited: ["finale_coffin"], flags: ["edran_cut", "vael_human", "vael_spared", ...flags] });
    const asked = resolvedText("finale_coffin", at("met_alden"));
    expect(asked).toContain("— Не — казва Алден");
    expect(asked.endsWith("Как ще постъпиш?")).toBe(true);
    expect(resolvedText("finale_coffin", at())).not.toContain("Алден");
    expect(resolvedText("finale_end", choose(at("met_alden"), "coffin_open"))).toContain("Алден през цялото време гледа встрани");
    expect(resolvedText("finale_end", choose(at(), "coffin_open"))).not.toContain("Алден");
  });

  it("sends Alden's men after Vael only when they are there", () => {
    const end = (...flags: string[]) => resolvedText("finale_end", { ...start(), flags: ["spirit_kept", "rite_failed", ...flags] });
    expect(end("met_alden")).toContain("Алден и хората му вече тичат натам");
    expect(end("met_alden")).toContain("Изпуснахме го");
    expect(end("met_alden")).not.toContain("Тръгваш натам.");
    expect(end()).not.toContain("Алден");
    expect(end()).toContain("Тръгваш натам.");
  });

  it("does not lift the same latch twice", () => {
    const end = (...flags: string[]) => resolvedText("finale_end", { ...start(), flags: ["vael_killed", "vael_human", "edran_cut", "brenor_inside", ...flags] });
    for (const seal of [[], ["seal_delayed"]]) {
      expect(end(...seal, "brenor_reached")).toContain("Резето още е вдигнато");
      expect(end(...seal, "brenor_reached")).not.toContain("вдигаш резето");
      expect(end(...seal)).toContain("вдигаш резето");
      expect(end(...seal)).not.toContain("Резето още е вдигнато");
    }
  });

  it("explains how Varden's troop found the seat on every route", () => {
    const at = (scene: string, ...flags: string[]) => resolvedText(scene, { ...start(), flags });
    for (const scene of ["rite_signal", "rite_signal_quiet"]) {
      expect(at(scene)).toContain("по коловозите на конвоя");
      expect(at(scene, "met_marten")).not.toContain("по коловозите на конвоя");
    }
    expect(at("cell_land_late")).toContain("по същите коловози");
    expect(at("land_marten")).toContain("Тръгнах по коловозите");
  });

  it("promises the last blow only when it can fell Edran", () => {
    const base = choose(choose(pathToSeat(), "seat_straight"), "rite_strike");
    const last = (hp: number) => {
      const encounter = { ...base.encounter!, combatStarted: true, round: RITE_WARN_ROUND, lastResolvedRound: RITE_WARN_ROUND - 1 };
      return riteClock({ ...base, encounter: { ...encounter, guards: { ...encounter.guards, g1: { ...encounter.guards.g1, hp } } } });
    };
    expect(last(4)).toContain("Повалиш ли Едран сега");
    expect(last(10)).toContain("С един удар няма да го повалиш");
  });

  it.each([["coffin_open", "Не ме будете"], ["coffin_leave", "сам е поискал да го затворят"]])("lets Kalian decide about the shut coffin with %s", (id, line) => {
    const at = { ...start(), sceneId: "finale_coffin", visited: ["finale_stance", "finale_coffin"], flags: ["edran_cut", "vael_human", "vael_killed", "brenor_inside"] };
    expect(resolvedText("finale_coffin", at)).toMatch(/^Ваел пада до ковчега[^]*Как ще постъпиш\?$/);
    const end = choose(at, id);
    const text = resolvedText("finale_end", end);
    expect(end.sceneId).toBe("finale_end");
    expect(text).toContain(line);
    expect(text).not.toContain("Ваел пада до ковчега");
  });

  it("names the man behind Radmir only with the order in hand and Vael still human", () => {
    const end = (...flags: string[]) => resolvedText("finale_end", { ...start(), flags });
    expect(end("order_known", "vael_human", "vael_killed", "edran_cut")).toContain("Той е пратил Радмир");
    expect(end("order_known", "vael_human", "vael_spared", "edran_cut")).toContain("— Синът му.");
    expect(end("order_known", "vael_killed", "rite_open")).toContain("Печатът е непознат");
    expect(end("know_father", "vael_human", "vael_killed", "edran_cut")).toContain("не знаеш кой е пратил Радмир");
  });

  it("never tells at the end what this route has not taught Kalian", () => {
    const outcomes = [
      ["vael_human", "edran_cut", "vael_killed"], ["vael_human", "edran_cut", "vael_spared"],
      ["edran_cut", "rite_open", "vael_killed"], ["edran_cut", "rite_open", "spirit_kept"],
      ["rite_failed", "vael_killed"], ["rite_failed", "spirit_kept"], ["seal_delayed", "vael_killed"],
    ];
    const extras = ["met_marten", "marten_signaled", "met_alden", "deren_with", "brenor_refused", "coffin_opened"];
    const scenes = ["finale_stance", "finale_coffin", "finale_end"];
    for (const outcome of outcomes) for (const brenor of ["brenor_freed", "brenor_inside"]) {
      for (let mask = 0; mask < 2 ** extras.length; mask += 1) {
        const base = [...outcome, brenor, ...extras.filter((_, bit) => mask & (1 << bit))];
        const tell = (...known: string[]) => scenes.map((id) =>
          resolvedText(id, { ...start(), flags: [...base, ...known] })).join("\n");
        const nothing = tell();
        expect(nothing, base.join()).not.toMatch(/заповед|сгънат|листа|восък|Синът му|пратил|прати Радмир|[Бб]аща/);
        const father = tell("know_father");
        expect(father, base.join()).not.toMatch(/заповед|сгънат|листа|восък|Синът му|Той е пратил|прати Радмир/);
        const order = tell("order_known");
        expect(/Той е пратил Радмир|Ти ли прати Радмир/.test(order), base.join()).toBe(outcome[0] === "vael_human");
      }
    }
  });

  it.each([["vael_killed"], ["vael_spared"], ["spirit_kept"]])("leaves Radmir's ring once with %s", (outcome) => {
    for (const troop of [[], ["met_marten"], ["marten_signaled"], ["met_marten", "marten_signaled"]]) {
      const text = resolvedText("finale_end", { ...start(), flags: [outcome, ...troop] });
      expect(text.split("пръстен с тъмен камък.")).toHaveLength(troop.length ? 3 : 2);
      expect(text.split("По-малък е, отколкото го помниш")).toHaveLength(2);
    }
  });

  it("tells what became of Vael and the priest afterwards", () => {
    const end = (...flags: string[]) => resolvedText("finale_end", { ...start(), flags });
    expect(end("spirit_kept", "rite_failed", "brenor_inside")).toMatch(/Наведнъж\.\n[^]*— Ваел — казва\.$/);
    expect(end("spirit_kept", "rite_failed", "brenor_freed")).toContain("Някой вика ли?");
    expect(end("vael_spared", "vael_human", "edran_cut", "brenor_freed")).toContain("Треската не спада");
    expect(end("vael_spared", "vael_human", "edran_cut", "brenor_freed")).not.toContain("Някой вика ли?");
  });

  it("lists in the duel help only what is at hand", () => {
    const state = choose(pathToSeat(), "seat_edrian");
    const bare = { ...state, inventory: {} };
    expect(bossHelp(bare)).not.toMatch(/Билките|Димът|Огнената|Огледалото|заповедта/);
    expect(bossHelp({ ...bare, inventory: { fire_mix: 1 } })).toContain("Огнената смес");
  });

  it("keeps the written profiles", () => {
    expect(vaelKind(["edran_cut", "seal_delayed"])).toBe("vael_man");
    expect(vaelKind(["edran_cut", "brenor_refused"])).toBe("vael_man");
    expect(vaelKind(["edran_cut"])).toBe("vael_man");
    expect(vaelKind([])).toBe("vael_spirit");
    expect(bossStats({ kind: "edrian", flags: [], round: 1 })).toMatchObject({
      hp: 14, skill: 6, damage: 4,
    });
    expect(bossStats({ kind: "edrian", flags: [], round: 2, enraged: true })).toMatchObject({
      skill: 7, damage: 5,
    });
    expect(bossStats({ kind: "vael_man", flags: [], round: 1 })).toMatchObject({
      hp: 12, skill: 6, damage: 3,
    });
    expect(bossStats({ kind: "vael_spirit", flags: [], round: 1 })).toMatchObject({
      hp: 18, skill: 7, damage: 3,
    });
    expect(bossStats({ kind: "vael_spirit", flags: ["seal_delayed"], round: 1 }).hp).toBe(14);
    expect(bossStats({ kind: "vael_spirit", flags: ["circle_scattered"], round: 1 }).damage).toBe(2);
    expect(bossStats({
      kind: "vael_spirit",
      flags: ["brenor_refused"],
      round: 3,
    }).skill).toBe(6);
    expect(bossStats({
      kind: "vael_man",
      flags: [],
      round: 1,
      mirror: true,
    }).skill).toBe(4);
  });

  function pathToSeat(): GameState {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    state = choose(state, "kilns_watch");
    state = choose(state, "kilns_path");
    state = choose(state, "path_edge_stay");
    state = leaveRing(choose(state, "path_rush"));
    state = choose(state, "alden_hide");
    state = choose(state, "plan_narrow");
    return choose(state, "ambush_board");
  }

  it("fights Edrian once, at night, and names him only to those who heard the guards", () => {
    let state = pathToSeat();
    expect(state.sceneId).toBe("seat_entry");
    state = choose(state, "seat_edrian");
    expect(state.sceneId).toBe("edrian");
    expect(state.encounter?.bossAtRite).toBe(false);
    expect(state.encounter?.bossNamed).toBe(true);
    expect(textOf(state)).toContain("Едран");
    const first = strike(state);
    expect(first.encounter?.lastRound?.participants.find((entry) => entry.id === "g1")?.skill).toBe(6);
    const second = strike(reduce(first, { type: "encounterAdvance" }));
    expect(second.encounter?.lastRound?.participants.find((entry) => entry.id === "g1")?.skill).toBe(7);
    state = winBoss(state);
    expect(state.sceneId).toBe("rite");
    expect(state.flags).toEqual(expect.arrayContaining(["edran_cut", "seal_delayed"]));
    expect(state.encounter).toBeNull();
    expect(textOf(state)).toContain("Тук лежи светецът.");
    expect(textOf(state)).not.toContain("Едран слага длан");
    expect(textOf(state)).not.toContain("обикаля капака");
    expect(choose(state, "rite_strike").sceneId).toBe("rite");
    state = choose(state, "rite_already_cut");
    expect(state.sceneId).toBe("finale_stance");
    expect(state.flags).toContain("vael_human");
    expect(state.encounter).toBeNull();
  });

  it("keeps Edrian enraged through a round without a hit", () => {
    let state = pathToSeat();
    state = choose(state, "seat_edrian");
    const hit = strike(state, 6, 1);
    expect(hit.encounter?.bossEnraged).toBe(true);
    const healed = strike(reduce(hit, { type: "encounterAdvance" }), 1, 6, "herbal_kit");
    expect(healed.encounter?.bossEnraged).toBe(true);
    const next = strike(reduce(healed, { type: "encounterAdvance" }), 6, 1);
    expect(next.encounter?.lastRound?.participants.find((entry) => entry.id === "g1")?.skill).toBe(7);
  });

  it("opens the man after a stopped rite and lets him be spared", () => {
    let state = pathToSeat();
    state = choose(state, "seat_seal");
    state = choose(state, "rite_strike");
    state = winBoss(state);
    expect(state.flags).toContain("vael_human");
    expect(textOf(state)).toContain("Ваел е пред теб без силата");
    expect(textOf(state)).not.toContain("Оттук не го оставяш");
    expect(choose(state, "finale_face").sceneId).toBe("finale_stance");
    const spared = choose(state, "finale_spare");
    expect(spared.sceneId).toBe("finale_coffin");
    expect(choose(spared, "coffin_open").sceneId).toBe("finale_end");
    expect(spared.flags).toContain("vael_spared");
    expect(spared.encounter).toBeNull();
    const fight = choose(state, "finale_kill");
    expect(fight.encounter?.bossKind).toBe("vael_man");
    expect(fight.encounter?.guards.g1.hp).toBe(12);
    const mirrored = strike(fight, 6, 1, "steel_mirror");
    expect(mirrored.inventory.steel_mirror).toBe(1);
    expect(mirrored.encounter?.lastRound?.participants.find((entry) => entry.id === "g1")?.skill).toBe(4);
    const recorded = strike({
      ...fight,
      flags: [...fight.flags, "order_known"],
    }, 1, 6, "record");
    expect(recorded.encounter?.bossRecordUsed).toBe(true);
    expect(recorded.encounter?.lastRound?.hits.filter((hit) => hit.to === "kalian")).toEqual([]);
    const killed = winBoss(fight);
    expect(killed.flags).toContain("vael_killed");
    expect(textOf(killed)).toContain("Ваел пада до ковчега");
  });

  it.each([[24, 0], [23, 1], [20, 4], [12, 6]])("previews healing at %i health before the enemy acts", (health, expected) => {
    expect(bossHerbalGain({ health, maxHealth: 24 })).toBe(expected);
  });

  it("spends smoke, keeps the mirror's absence from the cost, and delays the seal", () => {
    let state = pathToSeat();
    state = choose(state, "seat_edrian");
    expect(state.health).toBe(state.maxHealth);
    expect(visibleBossActions(state)).toContain("herbal_kit");
    expect(availableBossActions(state)).not.toContain("herbal_kit");
    expect(strike(state, 1, 6, "herbal_kit")).toBe(state);
    const wounded = { ...state, health: state.maxHealth - 1 };
    expect(availableBossActions(wounded)).toContain("herbal_kit");
    const herbs = strike(wounded, 1, 6, "herbal_kit");
    expect(herbs.inventory.herbal_kit ?? 0).toBe(0);
    expect(herbs.health).toBe(20);
    const smoked = strike(state, 6, 1, "smoke_vial");
    expect(smoked.inventory.smoke_vial ?? 0).toBe(0);
    expect(smoked.encounter?.lastRound?.hits).toEqual([]);
    const sealed = strike(reduce(smoked, { type: "encounterAdvance" }), 6, 1, "seal");
    const twice = strike(reduce(sealed, { type: "encounterAdvance" }), 6, 1, "seal");
    expect(twice.flags).toContain("seal_delayed");
    const left = reduce(twice, { type: "encounterRetreat" });
    expect(left.sceneId).toBe("rite");
    expect(left.flags).not.toContain("edran_cut");
    expect(left.encounter).toBeNull();
  });

  it("throws the fire before the first roll and can still die", () => {
    let state = pathToSeat();
    state = choose(state, "seat_edrian");
    state = { ...state, inventory: { ...state.inventory, fire_mix: 1 } };
    const burned = reduce(state, { type: "encounterResolve", itemId: "fire_mix" });
    expect(burned.inventory.fire_mix ?? 0).toBe(0);
    expect(burned.encounter?.guards.g1.hp).toBe(10);
    expect(burned.encounter?.phase).toBe("combat");
    expect(burned.encounter?.lastResolvedRound).toBe(0);
    let dying = choose(pathToSeat(), "seat_edrian");
    for (let round = 0; round < 8 && dying.encounter?.phase === "combat"; round += 1) {
      dying = strike(dying, 1, 6);
      if (dying.encounter?.phase === "combat") {
        dying = reduce(dying, { type: "encounterAdvance" });
      }
    }
    dying = reduce(dying, { type: "encounterReveal" });
    expect(dying.health).toBe(0);
    expect(dying.sceneId).toBe("edrian_death");
    expect(dying.encounter).toBeNull();
  });

  it("opens Vael from the river and lets an ally pull Kalian out", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    state = choose(state, "kilns_watch");
    state = choose(state, "kilns_boat");
    state = choose(state, "boat_hide");
    state = choose(state, "ambush_jump");
    expect(state.sceneId).toBe("seat_entry");
    state = choose(state, "seat_straight");
    state = choose(state, "rite_strike");
    state = reduce(state, { type: "encounterRetreat" });
    expect(state.sceneId).toBe("finale_stance");
    expect(state.flags).toContain("rite_failed");
    state = choose(state, "finale_face");
    expect(state.encounter?.id).toBe("vael");
    expect(state.encounter?.bossKind).toBe("vael_spirit");
    const held = reduce(state, { type: "encounterRetreat" });
    expect(held.sceneId).toBe("finale_end");
    expect(held.flags).toContain("spirit_kept");
    expect(held.flags).not.toContain("vael_killed");
  });

  it("does not let Kalian leave the spirit when he is alone", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    state = choose(state, "kilns_low_building");
    state = leaveKit(choose(state, "land_slope"));
    state = choose(state, "land_wait");
    state = choose(state, "land_brenor");
    state = choose(state, "ask_board");
    state = choose(state, "land_gate");
    expect(textOf(state)).toContain("Помогни на стареца");
    expect(textOf(state)).toContain("Че сега ще хванат и теб.");
    expect(textOf(state)).toContain("Оставяш го да пази и продължаваш сам.");
    expect(textOf(state)).not.toContain("докато те търсех из къщата");
    expect(textOf(state)).not.toContain("внимателно спуска резето");
    expect(textOf(state)).not.toContain("провериш дали е Бренор");
    state = choose(state, "seat_straight");
    state = choose(state, "rite_strike");
    state = reduce(state, { type: "encounterRetreat" });
    state = choose(state, "finale_face");
    expect(state.encounter?.bossKind).toBe("vael_spirit");
    const stayed = reduce(state, { type: "encounterRetreat" });
    expect(stayed.sceneId).toBe("vael");
    expect(stayed.encounter?.id).toBe("vael");
  });

  it("retreats before the lid, after it opens, and after the seal stops the rite", () => {
    let early = pathToSeat();
    early = choose(early, "seat_straight");
    early = choose(early, "rite_strike");
    expect(bossAlert(early)).toBeNull();
    early = reduce(early, { type: "encounterRetreat" });
    expect(early.sceneId).toBe("finale_stance");
    expect(early.flags).toContain("rite_failed");
    expect(early.flags).not.toContain("rite_open");
    expect(early.flags).not.toContain("edran_cut");
    expect(early.health).toBeGreaterThan(0);
    expect(textOf(early)).toContain("Едран се обръща към камъка и довършва обреда. Капакът се отмества.");

    let opened = pathToSeat();
    opened = choose(opened, "seat_straight");
    opened = choose(opened, "rite_strike");
    for (let round = 0; round < RITE_WARN_ROUND && !opened.flags.includes("rite_open"); round += 1) {
      expect(opened.encounter?.phase).toBe("combat");
      if (opened.encounter?.round === RITE_WARN_ROUND) {
        expect(riteClock(opened)).toContain("Последен ход преди пълния мрак");
      }
      opened = reduce(opened, { type: "encounterResolve", random: () => 0.4 });
      if (opened.encounter?.phase === "combat") {
        opened = reduce(opened, { type: "encounterAdvance" });
      }
    }
    expect(opened.flags).toContain("rite_open");
    expect(opened.encounter?.phase).toBe("combat");
    expect(bossAlert(opened)).toContain("Капакът се е отворил.");
    opened = reduce(opened, { type: "encounterRetreat" });
    expect(opened.sceneId).toBe("finale_stance");
    expect(opened.flags).not.toContain("rite_failed");
    expect(opened.flags).not.toContain("edran_cut");
    expect(opened.health).toBeGreaterThan(0);

    let sealed = pathToSeat();
    sealed = choose(sealed, "seat_straight");
    sealed = choose(sealed, "rite_strike");
    sealed = strike(sealed, 6, 1, "seal");
    sealed = reduce(sealed, { type: "encounterAdvance" });
    sealed = strike(sealed, 6, 1, "seal");
    expect(sealed.flags).toContain("seal_delayed");
    expect(sealed.flags).not.toContain("rite_open");
    sealed = reduce(sealed, { type: "encounterRetreat" });
    expect(sealed.sceneId).toBe("finale_stance");
    expect(sealed.flags).toContain("seal_delayed");
    expect(sealed.flags).not.toContain("rite_failed");
    expect(sealed.flags).not.toContain("edran_cut");
    expect(sealed.health).toBeGreaterThan(0);
  });

  it("kills Edrian on the warned round in time and after it too late", () => {
    let timed = pathToSeat();
    timed = choose(timed, "seat_straight");
    timed = choose(timed, "rite_strike");
    timed = winBoss(timed);
    expect(timed.flags).toContain("edran_cut");
    expect(timed.flags).not.toContain("rite_open");

    let late = pathToSeat();
    late = choose(late, "seat_straight");
    late = choose(late, "rite_strike");
    for (let round = 0; round < RITE_WARN_ROUND && !late.flags.includes("rite_open"); round += 1) {
      late = reduce(late, { type: "encounterResolve", random: () => 0.4 });
      if (late.encounter?.phase === "combat") late = reduce(late, { type: "encounterAdvance" });
    }
    expect(late.flags).toContain("rite_open");
    late = winBoss(late);
    expect(late.flags).toContain("edran_cut");
    expect(late.flags).toContain("rite_open");
    expect(late.sceneId).toBe("finale_stance");
    expect(vaelKind(late.flags)).toBe("vael_spirit");
    expect(bossStats({ kind: "vael_spirit", flags: late.flags, round: 1 }).skill).toBe(7);
    expect(textOf(late)).toContain("капакът се отвори преди последния ти удар");
  });

  it("does not delay the seal after the lid, even if the first hit was earlier", () => {
    let state = pathToSeat();
    expect(state.flags).toContain("alden_seal");
    state = choose(state, "seat_straight");
    state = choose(state, "rite_strike");
    state = strike(state, 6, 1, "seal");
    expect(state.encounter?.bossSealHits).toBe(1);
    expect(state.flags).not.toContain("seal_delayed");
    state = reduce(state, { type: "encounterAdvance" });
    while (!state.flags.includes("rite_open") && state.encounter?.phase === "combat") {
      state = reduce(state, { type: "encounterResolve", random: () => 0.4 });
      if (state.encounter?.phase === "combat") state = reduce(state, { type: "encounterAdvance" });
    }
    expect(state.flags).toContain("rite_open");
    expect(state.flags).not.toContain("seal_delayed");
    expect(state.encounter?.bossSealHits).toBe(1);
    expect(availableBossActions(state)).not.toContain("seal");
    expect(sealLockNote(state)).toContain("Печатът вече не хваща фугата.");
    const round = state.encounter?.round;
    const ignored = strike(state, 6, 1, "seal");
    expect(ignored.flags).not.toContain("seal_delayed");
    expect(ignored.flags).toContain("rite_open");
    expect(ignored.encounter?.bossSealHits).toBe(1);
    expect(ignored.encounter?.round).toBe(round);
    expect(ignored.encounter?.lastResolvedRound).not.toBe(round);
    expect(vaelKind(ignored.flags)).not.toBe("vael_man");
  });

  it("stops the rite when the second seal lands on the warned round", () => {
    let state = pathToSeat();
    state = choose(state, "seat_straight");
    state = choose(state, "rite_strike");
    while ((state.encounter?.round ?? 1) < RITE_WARN_ROUND - 1) {
      state = reduce(state, { type: "encounterResolve", random: () => 0.4 });
      state = reduce(state, { type: "encounterAdvance" });
    }
    expect(state.encounter?.round).toBe(RITE_WARN_ROUND - 1);
    state = strike(state, 6, 1, "seal");
    state = reduce(state, { type: "encounterAdvance" });
    expect(state.encounter?.round).toBe(RITE_WARN_ROUND);
    expect(riteClock(state)).toContain("Последен ход преди пълния мрак");
    state = strike(state, 6, 1, "seal");
    expect(state.flags).toContain("seal_delayed");
    expect(state.flags).not.toContain("rite_open");
    expect(state.encounter?.guards.g1.hp).toBeGreaterThan(0);
  });

  it("ends a dead attempt and restarts from the beginning", () => {
    let dying = choose(pathToSeat(), "seat_edrian");
    for (let round = 0; round < 8 && dying.encounter?.phase === "combat"; round += 1) {
      dying = strike(dying, 1, 6);
      if (dying.encounter?.phase === "combat") dying = reduce(dying, { type: "encounterAdvance" });
    }
    dying = reduce(dying, { type: "encounterReveal" });
    expect(dying.health).toBe(0);
    expect(dying.sceneId).toBe("edrian_death");
    expect(attemptEnded(dying)).toBe(true);
    const again = reduce(dying, { type: "newGame" });
    expect(again.health).toBe(24);
    expect(again.sceneId).not.toBe("edrian_death");
    expect(again.flags).not.toContain("edran_cut");
  });

  it("binds a found herbal kit on the ridge or keeps it for later", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    state = choose(state, "kilns_low_building");
    state = choose(state, "land_slope");
    expect(state.sceneId).toBe("land_kit");
    expect(textOf(state)).toContain("ленено вързопче");
    const skipped = choose(state, "land_kit_skip_high");
    expect(skipped.inventory.herbal_kit ?? 0).toBe(1);
    const full = choose(state, "land_kit_take_high");
    expect(full.inventory.herbal_kit).toBe(2);
    // Nothing to heal, so the page offers no choice and walks on.
    expect(full.sceneId).toBe("land_marten");
    expect(full.visited).not.toContain("land_care");
    expect(full.health).toBe(24);
    const empty = choose({ ...state, health: 10, inventory: {} }, "land_kit_skip_high");
    expect(empty.sceneId).toBe("land_marten");
    const capped = choose({ ...state, health: 20 }, "land_kit_take_high");
    const healed = choose(capped, "land_bind");
    expect(healed.health).toBe(24);
    expect(healed.inventory.herbal_kit).toBe(1);
    const open = choose({ ...state, health: 10 }, "land_kit_take_high");
    expect(open.sceneId).toBe("land_care");
    expect(textOf(open)).toContain("Кокалчето още кърви");
    const kept = choose(open, "land_keep");
    expect(kept.sceneId).toBe("land_marten");
    expect(kept.health).toBe(10);
    expect(kept.inventory.herbal_kit).toBe(2);
    const bound = choose(open, "land_bind");
    expect(bound.health).toBe(16);
    expect(bound.inventory.herbal_kit).toBe(1);
    expect(bound.sceneId).toBe("land_marten");
    expect(textOf(bound)).toContain("Притискаш билките към раните си");
    const stuffed = choose({ ...state, inventory: { smoke_vial: 8 } }, "land_kit_take_high");
    expect(stuffed.sceneId).toBe("pack_full");
    const passed = choose(stuffed, "pack_skip_find");
    expect(passed.inventory.herbal_kit ?? 0).toBe(0);
    expect(passed.inventory.smoke_vial).toBe(8);
    const swapped = choose(stuffed, "pack_drop_smoke_vial");
    expect(swapped.inventory.herbal_kit).toBe(1);
    expect(swapped.inventory.smoke_vial).toBe(7);
  });

  function boatWithWedge(): GameState {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    state = choose(state, "kilns_watch");
    state = choose(state, "kilns_boat");
    state = choose(state, "boat_wedge");
    return choose(state, "boat_held_hide");
  }

  it("braces a weak roll toward the coffin and leaves the jump separate", () => {
    const ready = boatWithWedge();
    expect(ready.sceneId).toBe("boat_ambush");
    expect(ready.inventory.stern_wedge).toBe(1);
    const locked = choose(
      { ...ready, inventory: { ...ready.inventory, stern_wedge: 0 } },
      "ambush_wedge",
    );
    expect(locked.sceneId).toBe("boat_ambush");
    expect(locked.inventory.stern_wedge ?? 0).toBe(0);
    const armed = choose(ready, "ambush_wedge");
    expect(armed.sceneId).toBe("ambush_coffin_check");
    expect(armed.inventory.stern_wedge ?? 0).toBe(0);
    expect(armed.flags).toContain("stern_held");
    expect(textOf(armed)).toContain("Набиваш дървения клин");
    expect(textOf(armed)).not.toContain("се промъкваш покрай мъжа с ножа");
    const weak = rollFail(armed);
    expect(weak.sceneId).toBe("seat_entry");
    expect(weak.visited).toContain("ambush_coffin_braced");
    expect(weak.visited).toContain("bank_after");
    expect(weak.health).toBe(24);
    expect(weak.flags).toContain("met_alden");
    expect(weak.flags).not.toContain("saw_seal");
    expect(weak.flags).not.toContain("malek_saw");
    expect(textOf(weak)).toContain("Греблото профучава над рамото ти");
    expect(textOf(weak)).toContain("дървеният клин се чупи");
    expect(textOf(weak)).toContain("невредим, но далеч от печата");
    expect(textOf(weak)).not.toContain("кръг, черта, точка");
    const good = reduce(armed, {
      type: "storyCheck",
      sceneId: "ambush_coffin_check",
      random: () => 0.99,
    });
    expect(good.flags).toContain("saw_seal");
    expect(good.health).toBe(24);
    expect(good.visited).toContain("ambush_coffin_ok");
    expect(textOf(good)).toContain("кръг, черта, точка");
    let bare = choose(pack(start()), "choose_a");
    bare = choose(bare, "a3");
    bare = choose(bare, "a3a");
    bare = choose(bare, "kilns_watch");
    bare = choose(bare, "kilns_boat");
    bare = choose(bare, "boat_hide");
    const hurt = rollFail(choose(bare, "ambush_coffin"));
    expect(hurt.health).toBe(19);
    expect(hurt.flags).toContain("malek_saw");
    expect(hurt.flags).not.toContain("saw_seal");
    expect(hurt.flags).not.toContain("stern_held");
    expect(textOf(hurt)).toContain("Ножът те намира");
    expect(textOf(hurt)).toContain("се промъкваш покрай мъжа с ножа");
    expect(textOf(hurt)).not.toContain("Набиваш дървения клин");
    const jumped = choose(bare, "ambush_jump");
    expect(jumped.sceneId).toBe("seat_entry");
    expect(jumped.flags).toContain("met_alden");
    expect(jumped.flags).not.toContain("stern_held");
    expect(jumped.flags).not.toContain("saw_seal");
    expect(jumped.health).toBe(24);
  });

  it.each([
    ["path_plan", "alden_tell"],
    ["path_plan", "alden_hide"],
    ["path_plan_early", "path_ring_tell"],
    ["path_plan_early", "path_ring_hide"],
  ])("overtakes the boat across the hill before the scouting (%s, %s)", (id, choiceId) => {
    const text = resolvedText(id, { ...start(), decisions: [{ sceneId: "path_meet", choiceId }] });
    expect(text).toContain("вие сте минали напряко");
    expect(text.indexOf("вие сте минали напряко")).toBeLessThan(text.indexOf("Докато още е светло"));
    expect(text).not.toContain("Алден");
  });

  it("shows the seal but no paper in Orven's bag", () => {
    const text = resolvedText("boat_search_ok", start());
    expect(text).toContain("само дрехи");
    expect(text).toContain("Кръгът пресича фугата");
    expect(text).not.toMatch(/лист/u);
  });

  it("lets the cloak ring open the meeting and still leave Brenor unsaid", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    state = choose(state, "kilns_watch");
    state = choose(state, "kilns_path");
    state = choose(state, "path_edge_stay");
    state = choose(state, "path_rush");
    expect(state.sceneId).toBe("path_ring");
    expect(textOf(state)).toContain("сплескан");
    state = choose(state, "path_ring_take");
    expect(state.sceneId).toBe("path_meet");
    expect(state.inventory.cloak_ring).toBe(1);
    const ignored = choose(state, "path_ring_show");
    expect(ignored.sceneId).toBe("path_meet_ring");
    expect(textOf(ignored)).toContain("скъсаната закопчалка");
    expect(textOf(ignored)).toContain("Където ще ги причакаме, има канавка");
    expect(textOf(ignored)).not.toContain("Алден");
    expect(ignored.inventory.cloak_ring ?? 0).toBe(0);
    state = choose(ignored, "path_ring_hide");
    expect(state.flags).toContain("withheld");
    expect(state.flags).toContain("ditch_early");
    expect(state.flags).not.toContain("told_alden");
    expect(state.sceneId).toBe("path_plan_early");
    expect(textOf(state)).toContain("камъните при входа на канавката");
    expect(textOf(state)).toContain("показва канавката зад дърветата и камъните при входа ѝ");
    expect(textOf(state)).not.toContain("показва канавката с брадичка");
    state = choose(state, "plan_early_low");
    state = choose(state, "ambush_board");
    expect(state.sceneId).toBe("path_water");
    expect(textOf(state)).toContain("на светло");
    expect(textOf(state)).toContain("помниш камъните при входа, които огледа на светло");
    const shore = choose(state, "path_water_hand");
    expect(shore.visited).toContain("path_ashore");
    expect(shore.flags).not.toContain("ditch_reached");
    expect(shore.sceneId).toBe("seat_entry");
    const ditch = choose(state, "path_water_ditch");
    expect(ditch.flags).toContain("ditch_reached");
    expect(ditch.visited).toContain("path_ditch_out");
    expect(ditch.visited).not.toContain("path_ashore");
    expect(textOf(ditch)).toContain("Загребваш към камъните");
    expect(ditch.sceneId).toBe("seat_entry");
  });

  it("asks what to leave when the pack is full, and can pass on the find", () => {
    let state = choose(pack(start()), "choose_a");
    state = choose(state, "a3");
    state = choose(state, "a3a");
    state = choose(state, "kilns_watch");
    state = choose(state, "kilns_path");
    state = choose(state, "path_edge_stay");
    state = choose(state, "path_rush");
    state = { ...state, inventory: { herbal_kit: 8 } };
    state = choose(state, "path_ring_take");
    expect(state.sceneId).toBe("pack_full");
    expect(state.inventory.cloak_ring ?? 0).toBe(0);
    const skipped = choose(state, "pack_skip_find");
    expect(skipped.sceneId).toBe("path_meet");
    expect(skipped.inventory.cloak_ring ?? 0).toBe(0);
    expect(skipped.inventory.herbal_kit).toBe(8);
    const swapped = choose(state, "pack_drop_herbal_kit");
    expect(swapped.sceneId).toBe("path_meet");
    expect(swapped.inventory.cloak_ring).toBe(1);
    expect(swapped.inventory.herbal_kit).toBe(7);
  });

  function nightRetreat(): GameState {
    let state = pathToSeat();
    state = choose(state, "seat_edrian");
    expect(state.sceneId).toBe("edrian");
    expect(state.encounter?.bossAtRite).toBe(false);
    state = reduce(state, { type: "encounterRetreat" });
    expect(state.sceneId).toBe("rite");
    expect(state.visited).toContain("edrian");
    expect(state.flags).not.toContain("edran_cut");
    expect(state.encounter).toBeNull();
    return state;
  }

  function riteFight(state: GameState, choiceId: string, flag: string): void {
    let next = choose(state, choiceId);
    expect(next.sceneId).toBe("rite_edrian");
    expect(next.encounter?.id).toBe("rite_edrian");
    expect(next.encounter?.bossAtRite).toBe(true);
    expect(next.encounter?.bossKind).toBe("edrian");
    expect(next.encounter?.round).toBe(1);
    expect(next.flags).toContain(flag);
    expect(next.visited).toContain("edrian");
    next = winBoss(next);
    expect(next.sceneId).toBe("finale_stance");
    expect(next.flags).toContain("edran_cut");
    next = choose(next, "finale_kill");
    expect(next.sceneId).toBe("vael");
    expect(next.encounter?.id).toBe("vael");
  }

  it.each([
    ["rite_strike", "Провираш се между двама души"],
    ["rite_flare", "Изстрелваш сигналната ракета"],
    ["rite_mirror", "Прибираш огледалото"],
    ["rite_brazier", "Прескачаш падналата факла"],
    ["rite_fire", "Хвърляш огнената смес"],
  ])("keeps the night duel and shows the chosen approach for %s", (choice, line) => {
    const before = nightRetreat();
    const night = resolvedText("edrian", before);
    expect(night).toContain("Излизаш от прохода");
    expect(night).not.toContain("Едран");
    const state = choose({
      ...before,
      inventory: { ...before.inventory, fire_mix: 1, signal_flare: 1, steel_mirror: 1 },
    }, choice);
    expect(state.sceneId).toBe("rite_edrian");
    const text = textOf(state);
    expect(text).toContain(line);
    expect(text).toContain("Сам няма да държа връзката дълго.");
    expect(text.includes("Събаряш факлата")).toBe(choice === "rite_brazier");
    expect(text.includes("заобикаляш пламъците")).toBe(choice === "rite_fire");
    expect(resolvedText("edrian", state)).toBe(night);
    expect(state.inventory.fire_mix ?? 0).toBe(choice === "rite_fire" ? 0 : 1);
    expect(state.inventory.steel_mirror).toBe(1);
    expect(state.inventory.signal_flare ?? 0).toBe(choice === "rite_flare" ? 0 : 1);
  });

  it("keeps Edran's night wound for the rite and tells the night between", () => {
    const night = choose(pathToSeat(), "seat_edrian");
    const hit = reduce(strike(night, 6, 1), { type: "encounterAdvance" });
    const left = reduce(strike(hit, 1, 6), { type: "encounterRetreat" });
    expect(left.visited.slice(-2)).toEqual(["edrian_left", "rite"]);
    expect(left.sceneId).toBe("rite");
    expect(left.edrianHp).toBe(10);
    expect(left.flags).toEqual(expect.arrayContaining(["edran_wounded", "night_hurt"]));
    const story = resolvedText("edrian_left", left);
    expect(story).toContain("Алден. Двама стражи");
    expect(story).toContain("Кървиш");
    expect(story).not.toContain("Пропълзяваш");
    expect(resolvedText("rite", left)).toContain("притиснал лакът към хълбока си");
    const saved = parseSave(JSON.stringify(serialize(left)))!.state;
    expect(saved.edrianHp).toBe(10);
    const duel = choose(saved, "rite_strike");
    expect(duel.encounter?.guards.g1.hp).toBe(10);
    expect(duel.encounter?.bossMaxHp).toBe(14);
    expect(duel.encounter?.bossEnraged).toBe(false);
  });

  it("starts the rite duel whole after an untouched night and in older saves", () => {
    const calm = reduce(choose(pathToSeat(), "seat_edrian"), { type: "encounterRetreat" });
    expect(calm.edrianHp).toBe(14);
    expect(calm.flags).not.toContain("edran_wounded");
    expect(calm.flags).not.toContain("night_hurt");
    expect(resolvedText("rite", calm)).not.toContain("хълбока");
    const { edrianHp: _hp, ...older } = { ...calm, visited: calm.visited.filter((id) => id !== "edrian_left") };
    const file = { ...serialize(older), contentVersion: "2026-12-27-clarity-3" };
    const restored = parseSave(JSON.stringify(file))!;
    expect(restored.state.edrianHp).toBeUndefined();
    expect(restored.presentation.cursor).toEqual(file.presentation!.cursor);
    expect(choose(restored.state, "rite_strike").encounter?.guards.g1.hp).toBe(14);
  });

  it.each([
    { flags: ["brenor_freed", "night_hurt"], has: "Чия е кръвта?", not: "Пропълзяваш" },
    { flags: ["brenor_freed"], has: "Бренор те дръпва", not: "Чия е кръвта?" },
    { flags: ["brenor_inside", "night_hurt"], has: "стягаш раната с ивица", not: "Алден" },
    { flags: ["brenor_inside", "met_alden"], has: "Изпод решетките се чува кашлица", not: "Кървиш" },
  ])("matches the hiding place to the company (%j)", ({ flags, has, not }) => {
    const text = resolvedText("edrian_left", { ...start(), flags });
    expect(text).toContain(has);
    expect(text).not.toContain(not);
    expect(text.endsWith("с плащ, обърнат наопаки.")).toBe(true);
  });

  it("joins Brenor in the yard only once after the night", () => {
    const flags = ["brenor_freed", "edran_wounded"];
    const text = resolvedText("rite", { ...start(), visited: ["edrian_left", "rite"], flags });
    expect(text).toMatch(/^Бренор наднича иззад стената/);
    expect(text).not.toContain("На разсъмване се връщаш");
    expect(text).toContain("хълбока");
  });

  it("counts down the rite on every round and only there", () => {
    let state = choose(choose(pathToSeat(), "seat_straight"), "rite_strike");
    expect(riteRoundsLeft(state)).toBe(8);
    state = reduce(state, { type: "encounterResolve", random: () => 0.4 });
    expect(riteRoundsLeft(state)).toBe(7);
    state = reduce(state, { type: "encounterAdvance" });
    expect(riteRoundsLeft(state)).toBe(7);
    expect(riteClock(state)).toContain("7");
    expect(riteRoundsLeft({ ...state, flags: [...state.flags, "seal_delayed"] })).toBeNull();
    expect(riteClock({ ...state, flags: [...state.flags, "seal_delayed"] })).toContain("Ходовете вече не се броят");
    expect(riteClock({ ...state, flags: [...state.flags, "rite_open"] })).toBeNull();
    expect(riteClock(choose(pathToSeat(), "seat_edrian"))).toBeNull();
  });

  it("says that the seal needs a second blow and never that he lets go of the lid", () => {
    let state = choose(choose(pathToSeat(), "seat_straight"), "rite_strike");
    state = reduce(strike(state, 6, 1, "seal"), { type: "encounterAdvance" });
    expect(bossAlert(state)).toContain("С още един удар");
    const done = strike(state, 6, 1, "seal");
    expect(done.encounter?.lastRound?.note).toContain("няма да се отвори докрай");
    expect(bossAlert(done)).toBeNull();
    const next = reduce(done, { type: "encounterAdvance" });
    expect(availableBossActions(next)).not.toContain("seal");
    expect(sealLockNote(next)).toBe("Печатът вече е повреден.");
    let angry = choose(choose(pathToSeat(), "seat_straight"), "rite_strike");
    angry = reduce(strike(angry, 6, 1), { type: "encounterAdvance" });
    expect(bossAlert(angry)).toContain("Отсега ударите му са по-тежки");
    const later = reduce(strike(angry, 1, 6), { type: "encounterAdvance" });
    expect(bossAlert(later) ?? "").not.toContain("по-тежки");
    expect(`${bossAlert(angry)} ${strike(angry, 1, 6).encounter?.lastRound?.note}`).not.toMatch(/пуска капака/);
  });

  it.each([[["met_alden"]], [["brenor_freed"]], [["deren_with"]], [[]]])(
    "offers a way out before the empowered Vael with %j", (company) => {
      const at = { ...start(), sceneId: "finale_stance", visited: ["finale_stance"], flags: ["rite_failed", ...company], health: 1 };
      expect(choicesForScene(at, "finale_stance").map(({ id }) => id)).toEqual(["finale_face", "finale_retreat"]);
      const left = choose(at, "finale_retreat");
      expect(left.sceneId).toBe("finale_end");
      expect(left.flags).toContain("spirit_kept");
      const text = resolvedText("finale_end", left);
      expect(text).toContain("Сваляш меча и отстъпваш");
      expect(text).not.toContain("Издърпват те");
      const human = { ...at, flags: [...at.flags, "vael_human"] };
      expect(choicesForScene(human, "finale_stance").map(({ id }) => id)).toEqual(["finale_kill", "finale_spare"]);
    });

  it.each([
    { flags: ["vael_killed", "rite_open"], saint: "Гърдите на светеца не помръдват" },
    { flags: ["vael_killed", "rite_failed"], saint: "Гърдите на светеца не помръдват" },
    { flags: ["spirit_kept", "rite_failed", "circle_scattered"], saint: "Изпод капака се чува дъх" },
    { flags: ["vael_killed", "vael_human", "edran_cut"], saint: "Двама от сивите плащове сядат до ковчега" },
    { flags: ["vael_spared", "vael_human", "edran_cut", "seal_delayed"], saint: "Двама от сивите плащове сядат до ковчега" },
    { flags: ["vael_killed", "vael_human", "edran_cut", "brenor_refused", "met_alden"], saint: "Ще го върнем, където беше" },
  ])("tells the saint's fate once (%j)", ({ flags, saint }) => {
    const text = resolvedText("finale_end", { ...start(), visited: ["vael"], flags });
    const all = ["Гърдите на светеца не помръдват", "Изпод капака се чува дъх", "Двама от сивите плащове сядат до ковчега", "Ще го върнем, където беше"];
    expect(all.filter((line) => text.includes(line))).toEqual([saint]);
    expect(text.split("разтрива пръстите")).toHaveLength(2);
    expect(text.includes("Никой не се навежда над жреца")).toBe(flags.includes("edran_cut"));
  });

  it.each([
    { flags: ["brenor_freed"], last: "Той протяга ръка и ти я поемаш." },
    { flags: ["brenor_freed", "brenor_refused"], last: "— Още ми се иска да вярвам на онзи с ръкавиците — казва. — Но днес му отказах." },
    { flags: ["brenor_inside", "brenor_refused"], last: "— Добре, че не спусна резето — казва той." },
  ])("answers Brenor and keeps his last word (%j)", ({ flags, last }) => {
    const text = resolvedText("finale_end", { ...start(), flags: [...flags, "vael_killed", "edran_cut", "rite_open", "order_known", "met_marten"] });
    expect(text.endsWith(last)).toBe(true);
    expect(text).toMatch(/— казваш\./);
  });

  it.each([
    { scene: "vael_death", visited: [], flags: ["brenor_freed"], has: "Тук съм, момче" },
    { scene: "vael_death", visited: [], flags: ["brenor_inside", "seal_delayed"], has: "вика някой изпод решетката" },
    { scene: "vael_death", visited: [], flags: ["brenor_inside", "rite_failed"], has: "Чакаш Бренор да се закашля" },
    { scene: "vael_death", visited: [], flags: ["brenor_inside", "rite_failed", "brenor_refused"], has: "По стълбите" },
    { scene: "edrian_death", visited: [], flags: ["brenor_freed"], has: "Бренор те вика да се върнеш" },
    { scene: "edrian_death", visited: ["rite_edrian"], flags: ["brenor_freed"], has: "Бренор вика името ти" },
    { scene: "edrian_death", visited: ["rite_edrian"], flags: ["brenor_inside"], has: "не в такт с тях" },
  ])("mentions Brenor in a death (%j)", ({ scene, visited, flags, has }) => {
    const text = resolvedText(scene, { ...start(), visited, flags });
    expect(text).toContain(has);
    expect(text.match(/Бренор/g)?.length ?? 0).toBeLessThanOrEqual(1);
  });

  it("lets Kalian doubt Brenor only when he knows how the healed follow", () => {
    const at = (scene: string, flags: string[]) => resolvedText(scene, { ...start(), flags: ["brenor_freed", ...flags] });
    expect(at("land_fork", ["know_father"])).toContain("Не знам дали бих усетил разликата");
    expect(at("land_fork", [])).not.toContain("Разказът му за треската");
    expect(at("land_fork", [])).toContain("Накъде ще тръгнеш?");
    expect(at("seat_road", ["know_father"])).toContain("спри ме");
    expect(at("seat_road", ["know_draught"])).not.toContain("спри ме");
  });

  it.each([
    { flag: "told_column", line: "Отрядът вече идва" },
    { flag: "stayed_silent", line: "Приличаш на Бренор" },
    { flag: "lied_only_brenor", line: "Иска ми се да беше вярно" },
  ])("plays out the answer before the murder ($flag)", ({ flag, line }) => {
    const text = resolvedText("cell_murder", { ...start(), flags: [flag] });
    expect(text.indexOf(line)).toBeGreaterThanOrEqual(0);
    expect(text.indexOf(line)).toBeLessThan(text.indexOf("Малек го пробожда"));
    expect(text).not.toContain("долната врата");
  });

  it("starts a new rite duel after a night retreat", () => {
    riteFight(nightRetreat(), "rite_brazier", "circle_scattered");
    const fire = nightRetreat();
    riteFight(
      { ...fire, inventory: { ...fire.inventory, fire_mix: 1 } },
      "rite_fire",
      "circle_scattered",
    );
    riteFight(nightRetreat(), "rite_mirror", "marten_signaled");
    const flare = nightRetreat();
    riteFight(
      { ...flare, inventory: { ...flare.inventory, signal_flare: 1 } },
      "rite_flare",
      "marten_signaled",
    );
    const struck = choose(nightRetreat(), "rite_strike");
    expect(struck.sceneId).toBe("rite_edrian");
    expect(struck.encounter?.bossAtRite).toBe(true);
    const won = winBoss(struck);
    expect(won.sceneId).toBe("finale_stance");
    expect(choose(won, "finale_kill").sceneId).toBe("vael");
  });

  it("drops the two-fingered man at the seat after Malek dies", () => {
    let dead = choose(pack(start()), "choose_a");
    dead = choose(dead, "a3");
    dead = choose(dead, "a3b");
    dead = choose(dead, "cell_wait");
    dead = choose(dead, "cell_silent");
    dead = choose(dead, "cell_fight");
    dead = reduce(dead, { type: "storyCheck", sceneId: dead.sceneId, random: () => 0.99 });
    expect(dead.flags).toContain("malek_dead");
    dead = choose(dead, "cell_recover");
    dead = choose(dead, "cell_horse");
    expect(dead.sceneId).toBe("land_marten");
    dead = choose(dead, "land_alone");
    dead = rollFail(dead);
    expect(dead.sceneId).toBe("seat_entry");
    expect(dead.visited).toContain("land_marten");
    expect(textOf(dead)).not.toContain("бърше ножа си в ръкава");
    let living = choose(pack(start()), "choose_a");
    living = choose(living, "a3");
    living = choose(living, "a3a");
    living = choose(living, "kilns_low_building");
    living = leaveKit(choose(living, "land_slope"));
    living = choose(living, "land_alone");
    living = rollFail(living);
    expect(living.flags).not.toContain("malek_dead");
    expect(textOf(living)).toContain("бърше ножа си в ръкава");
  });

  it("changes the ambush opening and aftermath by the chosen plan", () => {
    const withFlags = (flags: string[]): GameState => ({ ...start(), flags });
    expect(resolvedText("path_ambush", withFlags(["ambush_narrow"]))).toContain(
      "Лодката влиза под клоните",
    );
    expect(resolvedText("path_ambush", withFlags(["ambush_low"]))).toContain(
      "Брегът е нисък и открит",
    );
    expect(resolvedText("path_boarded", withFlags(["ambush_narrow"]))).toContain(
      "Удряш коляно в камъните",
    );
    expect(resolvedText("path_burned", withFlags(["ambush_low"]))).toContain(
      "Ранените на брега вече са излезли",
    );
  });

  it("changes the boat ambush by where Kalian waited", () => {
    const withFlags = (flags: string[]): GameState => ({ ...start(), flags });
    const hidden = resolvedText("boat_ambush", withFlags(["stayed_hidden"]));
    expect(hidden).toContain("Излизаш изпод платнището");
    expect(hidden.indexOf("протяга ръка")).toBeGreaterThan(hidden.indexOf("Излизаш изпод платнището"));
    expect(resolvedText("boat_ambush", withFlags(["stern_ready"]))).toContain(
      "Още вчера разви въжето",
    );
    expect(resolvedText("boat_ambush", start())).not.toContain("Забелязва те до платнището");
    expect(resolvedText("bank_after", withFlags(["stern_ready"]))).toContain(
      "Въжето, което си подготвил",
    );
  });

  it("lets Radmir escape in every ending without repeating the scene", () => {
    const killed = resolvedText("finale_end", {
      ...start(),
      flags: ["vael_killed", "vael_human"],
    });
    const spared = resolvedText("finale_end", { ...start(), flags: ["vael_spared"] });
    expect(killed).toContain("Ваел пада до ковчега");
    const spirit = resolvedText("finale_end", { ...start(), flags: ["vael_killed"] });
    const kept = resolvedText("finale_end", { ...start(), flags: ["spirit_kept"] });
    for (const text of [killed, spirit]) {
      expect(text).toContain("Търсиш с поглед Радмир");
      expect(text).not.toContain("Радмир се отдръпва");
    }
    for (const text of [spared, kept]) {
      expect(text).toContain("Радмир се отдръпва");
      expect(text).not.toContain("Търсиш с поглед Радмир");
    }
  });

  it.each(["rite_failed", "rite_open"])("shows that Brenor was forced to drink after %s", (outcome) => {
    const text = resolvedText("finale_end", { ...start(), flags: ["vael_killed", "brenor_inside", outcome] });
    expect(text).toMatch(outcome === "rite_open" ? /Отказах да пия, но ми я изляха в устата насила/ : /Не искаше да пие\. Трима го държаха/);
    expect(text).toContain(outcome === "rite_open" ? "После нищо не помня." : "Оттогава не е продумал.");
    expect(text.includes("Някой вика ли?")).toBe(outcome === "rite_open");
  });

  it.each([
    { flags: [], visited: [], opening: "В деня на обреда вътрешният двор е пълен още преди пладне." },
    { flags: ["brenor_freed"], visited: [], opening: "Още преди пладне дворът е пълен." },
    { flags: ["brenor_freed", "order_known"], visited: [], opening: "Още преди пладне дворът е пълен." },
    { flags: ["edran_cut"], visited: ["edrian_down"], opening: "Дочакваш деня на обреда" },
    { flags: ["edran_cut", "brenor_freed"], visited: ["edrian_down"], opening: "Посред ден" },
  ])("places the rite around noon (%j)", ({ flags, visited, opening }) => {
    expect(resolvedText("rite", { ...start(), flags, visited: [...visited, "rite"] })).toContain(opening);
  });

  it.each(["a3b_kilns", "b1a_cell", "b2b_cell", "c2c_cell"])(
    "keeps the coffin's loading on Day 5 for %s",
    (cell) => {
      const at = (sceneId: string) => resolvedText(sceneId, { ...start(), visited: [cell, sceneId] });
      const text = `${at("cell_yard")}\n${at("cell_question")}`;
      const overnight = ["На следващия ден", "Още сутринта", "Прекарваш нощта"];
      if (cell === "c2c_cell") {
        for (const phrase of overnight) expect(text).not.toContain(phrase);
        expect(at("cell_yard")).toMatch(/^Привечер в двора/);
        expect(at("cell_question")).toContain("Привечер чуваш");
        expect(at("cell_question")).toContain("Изважда писмото от Варден");
      } else {
        for (const phrase of overnight) expect(text).toContain(phrase);
      }
      expect(at("cell_question").trim().split("\n").at(-1)).toBe("Как ще отговориш?");
    },
  );

  it("says why the men of Varden did not meet Vael when he left", () => {
    for (const flags of [["met_marten"], ["met_marten", "marten_signaled"]]) {
      expect(resolvedText("finale_end", { ...start(), flags: [...flags, "spirit_kept"] })).toContain("Ваел не е мина");
      expect(resolvedText("finale_end", { ...start(), flags: [...flags, "vael_killed"] })).not.toContain("Ваел не е мина");
    }
  });

  it("explains the empty yard and the two trails", () => {
    const alive = resolvedText("cell_leave", start());
    expect(alive.indexOf("Чакат ме с доклада")).toBeLessThan(alive.indexOf("Дворът е пуст"));
    expect(alive).toContain("Чакат ме с доклада");
    expect(resolvedText("cell_leave", { ...start(), flags: ["malek_dead"] })).not.toContain("Малек");
    expect(resolvedText("cell_question", start())).toContain("Пътува по суша с хората си");
    expect(resolvedText("cell_foot_choice", start())).toContain("по тях са откарали Бренор");
  });

  it.each([
    { scene: "path_plan", told: "alden_tell", hidden: "alden_hide" },
    { scene: "path_plan_early", told: "path_ring_tell", hidden: "path_ring_hide" },
  ])("answers about Brenor at once in $scene", ({ scene, told, hidden }) => {
    const after = (choiceId: string) =>
      resolvedText(scene, { ...start(), decisions: [{ sceneId: "path_meet", choiceId }] });
    expect(after(told)).toContain("На лодката го няма");
    expect(after(told)).not.toContain("Алден");
    expect(after(hidden)).not.toContain("На лодката го няма");
  });

  it.each([
    { freed: false, down: false, order: false },
    { freed: true, down: false, order: false },
    { freed: false, down: true, order: false },
    { freed: true, down: true, order: false },
    { freed: true, down: false, order: true },
    { freed: false, down: false, order: true },
  ])("marks only Kalian's thought at the rite (%j)", ({ freed, down, order }) => {
    const state = {
      ...start(), sceneId: "rite",
      visited: [...(down ? ["edrian_down"] : []), ...(order ? ["seat_record_scene"] : []), "rite"],
      flags: [...(freed ? ["brenor_freed"] : []), ...(order ? ["order_known"] : [])],
    };
    const marked = buildStream(state).flatMap((b) =>
      b.kind === "paragraph" && b.ritualThought ? [b.text] : []);
    expect(marked).toEqual(["Какво става тук, по дяволите?"]);
    const text = textOf(state);
    expect(text.includes("се чува кашлицата на Бренор")).toBe(freed && order);
    expect(text.includes("Едран, готов ли си?")).toBe(!down);
    expect(text.includes("Едран")).toBe(!down);
    if (down) expect(choicesForScene(state, "rite").map((c) => c.label).join(" ")).not.toContain("Едран");
    expect(text).toContain("Радмир, всички ли са по местата си?");
    expect(text).toContain("Да не останат свидетели.");
    expect(text).not.toContain("Ваел");
    expect(text.includes("Бренор те пресреща")).toBe(freed && order);
    expect(text.includes("На разсъмване се връщаш при завоя")).toBe(freed && !order && !down);
    expect(text.includes("Заповедта е да убият баща ти.")).toBe(order);
  });

  it("does not give away the order before searching the chest", () => {
    const choice = SCENE_BY_ID.seat_entry?.choices?.find((c) => c.id === "seat_record");
    expect(choice?.label).toContain("сандъка");
    expect(choice?.label).not.toContain("заповед");
    const result = choose(pathToSeat(), "seat_record");
    expect(result.flags).toContain("order_known");
    expect(textOf(result)).toContain("Заповедта е да убият баща ти.");
    expect(textOf(result)).not.toContain("Бренор те пресреща");
  });

  it.each([
    { flags: ["vael_human", "brenor_freed"], cue: "Вдигаш меча си." },
    { flags: ["met_alden"], cue: "Алден изскача отляво" },
    { flags: ["brenor_freed"], cue: "Бренор те побутва" },
    { flags: ["deren_with"], cue: "Насочваш меча към гърдите му" },
  ])("opens the duel according to who can strike Vael first (%j)", ({ flags, cue }) => {
    const duel = resolvedText("vael", { ...start(), flags });
    expect(duel).toContain(cue);
    expect(duel.includes("Бренор")).toBe(cue.startsWith("Бренор"));
    expect(duel.includes("Алден")).toBe(cue.startsWith("Алден"));
  });

  it.each([
    { visited: "c1b_armory", known: "портата" },
    { visited: "c3b_armory", known: "портата" },
    { visited: "c2b_captive", known: "храстите под поста" },
    { visited: "path_blade", known: null },
    { visited: "path_camp", known: null },
  ])("recognizes Alden before the first line only after the post (%j)", ({ visited, known }) => {
    const text = resolvedText("path_meet", { ...start(), visited: [visited, "path_meet"] });
    expect(text.includes("Алден")).toBe(known !== null);
    if (known) {
      expect(text).toContain(known);
      expect(text.indexOf("Алден")).toBeLessThan(text.indexOf("—"));
    }
    expect(text.includes("къс меч")).toBe(visited === "path_blade");
    expect(text).toContain("каменният ковчег, който изнесоха от Северния пост");
    expect(text.split("Как ще постъпиш?")).toHaveLength(2);
  });

  it("explains the order after the ritual and keeps only its consequence at the ending", () => {
    const ending = resolvedText("finale_end", { ...start(), flags: ["order_known"] });
    const stance = resolvedText("finale_stance", { ...start(), flags: ["order_known"] });
    expect(ending).toContain("Печатът е непознат");
    expect(ending).not.toContain("заповедта да убият");
    expect(ending).not.toContain("кой е дал заповедта");
    expect(ending).not.toContain("Пръстенът ти");
    expect(stance).toContain("заповедта да убият");
  });

  it.each([
    { flags: ["edran_cut", "rite_open"], outcome: "капакът се отвори преди последния ти удар", transfer: true },
    { flags: ["rite_open", "circle_scattered", "brenor_refused"], outcome: "отворения ковчег", transfer: true },
    { flags: ["edran_cut", "seal_delayed", "vael_human"], outcome: "Не е взел нищо.", transfer: false },
    { flags: ["edran_cut", "brenor_refused", "vael_human"], outcome: "Нищо в него не се е променило.", transfer: false },
    { flags: ["edran_cut"], outcome: "Не е взел нищо.", transfer: false },
    { flags: ["seal_delayed"], outcome: "Не се отваря докрай", transfer: true },
    { flags: ["brenor_refused"], outcome: "ритъмът на обреда се разпада", transfer: true },
    { flags: ["circle_scattered"], outcome: "Кръгът е разбит.", transfer: true },
    { flags: ["marten_signaled"], outcome: "Началникът на Варден пръв си пробива път", transfer: true },
    { flags: ["rite_failed"], outcome: "Капакът се отмества.", transfer: true },
  ])("shows the specific ritual outcome before the revelation of Vael and the order (%j)", ({ flags, outcome, transfer }) => {
    const text = resolvedText("finale_stance", { ...start(), flags: [...flags, "order_known"] });
    const outcomeAt = text.indexOf(outcome);
    const daylightAt = text.indexOf("В двора постепенно се връща светлината.");
    const nameAt = text.indexOf("Ваел");
    const ringAt = text.indexOf("Радмир");
    const orderAt = text.indexOf("заповедта да убият");
    expect(outcomeAt).toBeGreaterThanOrEqual(0);
    expect(daylightAt).toBeGreaterThan(outcomeAt);
    expect(nameAt).toBeGreaterThan(daylightAt);
    expect(ringAt).toBeGreaterThan(nameAt);
    expect(orderAt).toBeGreaterThan(ringAt);
    expect(text.includes("концентрични пръстена")).toBe(transfer);
    expect(text.toLowerCase().includes("тъмни полупрозрачни нишки")).toBe(transfer);
    expect(text.includes("отваря очи")).toBe(transfer);
    expect(text.includes("— Ти ни излъга!")).toBe(transfer);
    expect(text.includes("Това ли обещахме да направим с него?")).toBe(transfer);
    expect(text.includes("— Приберете оръжията!")).toBe(transfer && !flags.includes("edran_cut"));
    if (transfer) {
      expect(text.indexOf("— Ти ни излъга!")).toBeGreaterThan(outcomeAt);
      expect(text.indexOf("— Ти ни излъга!")).toBeLessThan(daylightAt);
      expect(text).toContain("Между теб и водача вече не стои никой.");
    }
    expect(text).toContain("Той не знае кой си.");
    expect(text).not.toContain("ще те познае");
    expect(resolvedText("finale_stance", { ...start(), flags })).not.toContain("сгънатия лист");
  });

  it("keeps Deren outside the circle unless he came through the niche", () => {
    expect(resolvedText("finale_end", { ...start(), flags: ["deren_with"] })).toContain(
      "Дерен те чака отвън",
    );
    expect(
      resolvedText("finale_end", { ...start(), flags: ["deren_with", "deren_at_niche"] }),
    ).toContain("Намираш Дерен при нишата");
    expect(resolvedText("finale_stance", { ...start(), flags: ["deren_with"] })).toContain(
      "Дерен те чака отвън. Ако паднеш тук, няма да те види.",
    );
    expect(
      resolvedText("finale_stance", { ...start(), flags: ["deren_with", "deren_at_niche"] }),
    ).toContain("Дерен може да те издърпа");
  });

  it("requires cup knowledge before offering Brenor's refusal", () => {
    const atRite = { ...pathToSeat(), sceneId: "rite" as const, flags: ["brenor_freed"] };
    expect(choicesForScene(atRite, "rite").map((choice) => choice.id)).not.toContain("rite_refuse");
    const withCup = { ...atRite, flags: ["brenor_freed", "know_draught"] };
    expect(choicesForScene(withCup, "rite").map((choice) => choice.id)).toContain("rite_refuse");
  });

  it("lets Brenor teach the cup in the cell", () => {
    expect((SCENE_BY_ID.brenor_cell?.paragraphs ?? []).join("\n")).toContain("Горе ще има чаша");
    const state = choose(pathToSeat(), "seat_brenor");
    expect(state.visited).toContain("brenor_cell");
    expect(state.flags).toEqual(expect.arrayContaining(["brenor_reached", "know_draught"]));
  });

  it("hears the refusal below and keeps it intact after defeating the priest", () => {
    let state = choose(pathToSeat(), "seat_brenor");
    expect(textOf(state)).toContain("без да спуснеш резето");
    expect(textOf(state)).not.toContain("Бренор наднича иззад стената");
    state = choose(state, "rite_refuse");
    const refusal = resolvedText("rite_refuse_scene", state);
    expect(refusal).toContain("Чуваш как чашата се разбива");
    expect(refusal).not.toContain("излива отварата");
    state = choose(state, "rite_finish");
    expect(textOf(state)).toContain("Едран още се превива от болка");
    expect(textOf(state)).toContain("минава през предмишницата му");
    expect(state.encounter?.guards.g1.hp).toBe(10);
    state = winBoss(state);
    expect(state.flags).toContain("edran_cut");
    expect(resolvedText("rite_refuse_scene", state)).toBe(refusal);
    state = choose(choose(state, "finale_spare"), "coffin_leave");
    expect(textOf(state)).toContain("Добре, че не спусна резето");
    expect(textOf(state)).not.toContain("При портата е Бренор");
  });

  it.each(["seat_straight", "seat_edrian"])("brings free Brenor into the yard after %s", (action) => {
    let state = choose(pack(start()), "choose_a");
    state = choose(choose(state, "a3"), "a3a");
    state = choose(state, "kilns_low_building");
    state = leaveKit(choose(state, "land_slope"));
    state = choose(choose(state, "land_wait"), "land_brenor");
    state = choose(choose(state, "ask_draught"), "land_gate");
    state = choose(state, action);
    if (action === "seat_edrian") state = winBoss(state);
    expect(resolvedText("rite", state)).toContain("Бренор наднича иззад стената");
    state = choose(state, "rite_refuse");
    const refusal = resolvedText("rite_refuse_scene", state);
    expect(refusal).toContain("излива отварата");
    expect(refusal).not.toContain("слиза по стълбите");
    expect(refusal.includes("Едран се сгърчва")).toBe(action === "seat_straight");
    state = choose(state, "rite_leave");
    expect(resolvedText("finale_end", state)).toContain("При портата е Бренор");
  });

  it("keeps the cell-horse path from identifying the cart or the injured prisoner too early", () => {
    const high = resolvedText("land_marten", { ...start(), visited: ["land_high"] });
    const cell = resolvedText("land_marten", { ...start(), visited: ["cell_land_ride"] });
    expect(high).toContain("ранения с превързаната длан");
    expect(cell).toContain("Малек е убил Орвен");
    expect(cell).not.toContain("предната");
    expect(resolvedText("land_assault", { ...start(), visited: ["cell_land_ride", "land_marten"] })).toContain("предната каруца виждаш Бренор");
    expect(cell).not.toContain("ранения, който не успя");
  });
});
