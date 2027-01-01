import { describe, expect, it } from "vitest";
import { EPISODES } from "@/content/episodes";
import { SCENE_BY_ID } from "@/content/scenes";
import { episodeOn, episodeOpening } from "./episodes";
import type { Page } from "./pages";

const beat = (sceneId: string) => ({ blocks: [{ kind: "paragraph", sceneId }] }) as unknown as Page;

describe("episodes", () => {
  it("open at scenes the book has", () => {
    for (const id of EPISODES.keys()) expect(SCENE_BY_ID[id], id).toBeDefined();
  });

  it("are counted by what this reading has passed", () => {
    const visited = ["prologue", "prologue_news", "c_arrival", "c1", "kilns", "kilns_path"];
    expect(episodeOpening(visited, "prologue")).toEqual({ number: 1, title: "Вестта" });
    expect(episodeOpening(visited, "kilns")?.number).toBe(3);
    expect(episodeOpening(["prologue", "c_arrival", "c1b_armory", "kilns"], "kilns")?.number).toBe(4);
    expect(episodeOpening(visited, "c1")).toBeNull();
  });

  it("open once, with the first beat of the scene", () => {
    const visited = ["prologue", "a_arrival", "a3b_kilns", "kilns"];
    expect(episodeOpening(visited, "kilns")).toBeNull();
    expect(episodeOn(visited, beat("a_arrival"), beat("prologue"))?.number).toBe(2);
    expect(episodeOn(visited, beat("a_arrival"), beat("a_arrival"))).toBeNull();
  });
});
