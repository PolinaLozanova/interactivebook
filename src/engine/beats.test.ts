import { describe, expect, it } from "vitest";
import scenes from "../../docs/scenes.json";
import { applyCast } from "@/content/cast";
import { FILM_SCENES, FIRST_PICTURE, scenePictures } from "@/content/film";
import { SCENES } from "@/content/scenes";
import { beatPages, beatPictures } from "./beats";
import { reconstructText } from "./pages";
import { blocksForScene } from "./reading";

const cuts = [110, 240, 360];
const cues = (sceneId: string) => scenePictures(sceneId).cues;

describe("the story in beats", () => {
  it("keeps every written word, in order, on every screen", () => {
    for (const scene of SCENES) {
      const stream = blocksForScene(scene);
      for (const room of cuts) {
        const pages = beatPages(stream, room, cues);
        for (const block of stream) {
          if (block.kind !== "paragraph") continue;
          expect(reconstructText(pages, scene.id, block.index)).toBe(block.text.split(/\s+/u).filter(Boolean).join(" "));
        }
      }
    }
  });

  it("shows every answer list, fight and pack on its own beat", () => {
    for (const scene of SCENES) {
      const stream = blocksForScene(scene);
      const pages = beatPages(stream, 200, cues);
      const gates = stream.filter((block) => ["choices", "equipment", "encounter"].includes(block.kind)).length;
      expect(pages.filter((page) => page.blocks.some((block) => ["choices", "equipment", "encounter"].includes(block.kind)))).toHaveLength(gates);
      for (const page of pages) expect(page.blocks.length).toBeLessThanOrEqual(6);
    }
  });

  it("never waits on an empty beat", () => {
    for (const scene of SCENES) {
      for (const page of beatPages(blocksForScene(scene), 200, cues)) expect(page.blocks.length).toBeGreaterThan(0);
    }
  });

  it("finds the words of every picture in its scene", () => {
    const known = new Map(SCENES.map((scene) => [scene.id, blocksForScene(scene).map((block) => (block.kind === "paragraph" ? block.text : "")).join("\n") +
      applyCast(JSON.stringify(scenes.scenes.find((one) => one.id === scene.id)))]));
    // Fights, the kilns and the upper road put their words together from their own files.
    const spoken = applyCast(Object.values(import.meta.glob(["/src/content/*.ts", "!/src/content/filmScenes.ts"], { query: "?raw", import: "default", eager: true })).join("\n"));
    for (const [id, film] of Object.entries(FILM_SCENES)) {
      expect(known.has(id), id).toBe(true);
      for (const [start] of film.cues ?? []) expect(known.get(id)!.includes(applyCast(start)) || spoken.includes(applyCast(start)), `${id}: ${start}`).toBe(true);
    }
  });

  it("gives the first beats of the prologue the yard, then the rider", () => {
    const prologue = SCENES.filter((scene) => ["prologue", "prologue_rider", "prologue_news"].includes(scene.id));
    const pages = beatPages(prologue.flatMap((scene) => blocksForScene(scene)), 200, cues);
    const pictures = beatPictures(pages, scenePictures, FIRST_PICTURE);
    expect(pictures[0]).toBe("s1-pro-yard");
    for (const name of ["prologue-rider", "prologue-clasp", "s1-pro-infirmary", "prologue-orven-gate"]) expect(pictures).toContain(name);
  });

  it("never holds one picture for long, nor brings it back inside a scene", () => {
    for (const scene of SCENES) {
      const pictures = beatPictures(beatPages(blocksForScene(scene), 340, cues), scenePictures, FIRST_PICTURE);
      const runs = pictures.filter((name, index) => name !== pictures[index - 1]);
      expect(new Set(runs).size, `${scene.id}: ${runs.join(" ")}`).toBe(runs.length);
      let run = 0;
      pictures.forEach((name, index) => {
        run = name === pictures[index - 1] ? run + 1 : 1;
        expect(run, `${scene.id}: ${name}`).toBeLessThanOrEqual(3);
      });
    }
  });
});
