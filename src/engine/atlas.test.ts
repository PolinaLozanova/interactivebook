import { describe, expect, it } from "vitest";
import { ARRIVALS, TRAILS, WORLD, WORLD_IDS, arrivalCues, type WorldId } from "@/content/world";
import { SCENES, SCENE_BY_ID } from "@/content/scenes";
import { placesOfScenes, placesUpTo } from "./atlas";
import { beatPages } from "./beats";
import { blocksForScene } from "./reading";

const pagesOf = (...ids: string[]) =>
  beatPages(ids.flatMap((id) => blocksForScene(SCENE_BY_ID[id]!)), 200, arrivalCues);

const apart = (a: WorldId, b: WorldId) =>
  Math.hypot((WORLD[a].at[0] - WORLD[b].at[0]) * 0.75, WORLD[a].at[1] - WORLD[b].at[1]);

describe("the map in the fog", () => {
  it("opens the hut only when the story sees it", () => {
    const pages = pagesOf("prologue", "a_arrival");
    const hut = pages.findIndex((page) => page.blocks.some((block) => block.kind === "paragraph" && block.text.startsWith("Едва когато стигаш до билото")));
    expect(hut).toBeGreaterThan(0);
    expect(placesUpTo(pages, hut - 1)).toEqual(["fortress"]);
    expect(placesUpTo(pages, hut)).toEqual(["fortress", "hut"]);
  });

  it("tells the places of a finished reading in order and once", () => {
    expect(placesOfScenes(["prologue", "b_arrival", "kilns", "kilns_boat", "bank_after", "seat_entry", "kilns"]))
      .toEqual(["fortress", "mill", "kilns", "boat", "bank", "seat"]);
    expect(placesOfScenes([])).toEqual([]);
  });

  it("can reach every place, and only from scenes that exist", () => {
    const known = new Set(SCENES.map((scene) => scene.id));
    for (const id of Object.keys(ARRIVALS)) expect(known.has(id), id).toBe(true);
    const reachable = new Set(Object.values(ARRIVALS).flatMap((list) => list!.map(([, place]) => place)));
    expect([...reachable].sort()).toEqual([...WORLD_IDS].sort());
  });

  it("does not lie about what lies near and what lies far", () => {
    for (const place of ["post", "hut", "mill", "kilns"] as const) {
      expect(apart("fortress", place)).toBeGreaterThan(1.8 * apart("post", "kilns"));
    }
    expect(WORLD.mill.at[1]).toBeGreaterThan(WORLD.post.at[1]);
    expect(apart("kilns", "seat")).toBeGreaterThan(2 * apart("mill", "kilns"));
    expect(apart("post", "kilns")).toBeGreaterThan(apart("post", "mill"));
    // The long roads are never drawn, so their length is never told.
    for (const way of Object.keys(TRAILS)) expect(way).not.toMatch(/fortress|seat/u);
  });
});
