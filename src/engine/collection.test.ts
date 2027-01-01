import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MET_KEYS } from "@/content/cast";
import { FILM_SCENES } from "@/content/filmScenes";
import { GALLERY } from "@/content/gallery";
import { ACHIEVEMENTS, COLLECTION_KEY, collectDeeds, collectPictures, collection, forgetCollection, settleDeeds } from "./collection";
import { SCENE_BY_ID } from "@/content/scenes";
import { createInitialState } from "./state";
import type { GameState } from "./types";

const at = (patch: Partial<GameState>): GameState => ({ ...createInitialState(), ...patch });
const data = new Map<string, string>();

beforeEach(() => {
  data.clear();
  forgetCollection();
  vi.stubGlobal("window", { localStorage: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  } });
});
afterEach(() => vi.unstubAllGlobals());

describe("the gallery", () => {
  it("holds only pictures the story shows, each once and each with its small copy", () => {
    const shown = new Set(Object.values(FILM_SCENES).flatMap((scene) => [scene.opening, ...(scene.cues ?? []).map(([, name]) => name)]));
    const all = GALLERY.flat();
    const small = new Set(Object.keys(import.meta.glob("/public/images/gallery/*.webp")).map((path) => path.split("/").at(-1)!.replace(".webp", "")));
    expect(new Set(all).size).toBe(all.length);
    expect(all.filter((name) => !shown.has(name))).toEqual([]);
    expect(all.filter((name) => !small.has(name))).toEqual([]);
  });

  it("keeps what was seen after a restart, the scratched clasp as the same picture", () => {
    collectPictures(["prologue-clasp-scratched", "s1-pro-yard", "s1-pro-under-bridge"]);
    forgetCollection();
    expect(collection().pictures).toEqual(["prologue-clasp", "s1-pro-under-bridge"].filter((name) => GALLERY.flat().includes(name)));
  });

  it("starts anew from a broken record", () => {
    data.set(COLLECTION_KEY, "{oops");
    expect(collection().pictures).toEqual([]);
  });
});

describe("achievements", () => {
  it("name only scenes, choices and flags the story has", () => {
    const source = ACHIEVEMENTS.map(({ done }) => done.toString()).join();
    for (const id of ["a3b_kilns", "b1a_cell", "b2b_cell", "c2c_cell", "boat_captive", "path_fall", "edrian_left", "rite_left", "brenor_talk", "brenor_cell"]) expect(SCENE_BY_ID[id]).toBeDefined();
    const choices = Object.values(SCENE_BY_ID).flatMap((scene) => scene.choices ?? []).map(({ id }) => id);
    for (const [, id] of source.matchAll(/chose\("([a-z_]+)"\)/gu)) expect(choices).toContain(id);
  });

  it("give nothing at the start and nothing twice", () => {
    collectDeeds(createInitialState());
    expect(collection().earned).toEqual([]);
    const dropped = at({ flags: ["clasp_scratched"], visited: ["prologue", "brenor_talk"] });
    expect(collectDeeds(dropped)).toBe(true);
    expect(collectDeeds(dropped)).toBe(false);
    expect(collection().earned).toEqual(["dropped"]);
    settleDeeds();
    expect(collection().fresh).toEqual([]);
    expect(collection().earned).toEqual(["dropped"]);
  });

  it("count different deaths over several readings", () => {
    for (const sceneId of ["bank_death", "bank_death", "cell_death"]) collectDeeds(at({ sceneId, health: 0 }), true);
    expect(collection().earned).toContain("blood");
    expect(collection().earned).not.toContain("cat");
    collectDeeds(at({ sceneId: "path_fall", health: 0, visited: ["path_fall"] }), true);
    expect(collection().earned).toEqual(expect.arrayContaining(["cat", "ledge"]));
  });

  it("tell a victory without a step back from one with it", () => {
    const won = { sceneId: "finale_end", flags: ["vael_killed"] };
    collectDeeds(at({ ...won, visited: ["rite_left", "finale_end"] }), true);
    expect(collection().earned).toEqual(["retreat"]);
    collectDeeds(at({ ...won, visited: ["finale_end"] }), true);
    expect(collection().earned).toEqual(["retreat", "stand"]);
  });

  it("ask for every road to be walked, and for everyone to be met", () => {
    for (const choiceId of ["choose_a", "choose_b", "choose_c"]) {
      collectDeeds(at({ visited: ["prologue"], decisions: [{ sceneId: "prologue_equipment", choiceId }] }));
      expect(collection().roads).not.toContain(choiceId);
      collectDeeds(at({ visited: ["kilns"], decisions: [{ sceneId: "prologue_equipment", choiceId }] }));
    }
    expect(collection().earned).toEqual(["roads"]);
    collectDeeds(at({ met: [...MET_KEYS] }));
    expect(collection().earned).toEqual(["roads", "table"]);
  });
});
