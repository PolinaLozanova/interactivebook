import { describe, expect, it } from "vitest";
import { livingOf } from "@/components/phone/living";
import { FILM_SCENES, isMemory, pictureAfterFall } from "./film";
import { comesAlive, DARK_PLACES, ECLIPSE, FLAMES, MIST, RAIN } from "./filmEffects";

const painted = new Set(Object.values(FILM_SCENES).flatMap((scene) => [
  ...(scene.opening ? [scene.opening] : []),
  ...(scene.cues ?? []).map(([, name]) => name),
]));
const known = (name: string) => painted.has(name) || [...painted].some((item) => pictureAfterFall(item, ["clasp_scratched"]) === name);

describe("the moving paintings", () => {
  it("names only paintings of the story", () => {
    for (const name of [...RAIN, ...MIST, ...DARK_PLACES, ...Object.keys(ECLIPSE), ...Object.keys(FLAMES)]) {
      expect(known(name), name).toBe(true);
      expect(livingOf(name), name).not.toBeNull();
      expect(comesAlive(name)).toBe(true);
    }
  });

  it("keeps every flame inside its painting", () => {
    for (const [name, flames] of Object.entries(FLAMES)) {
      expect(flames.length, name).toBeLessThanOrEqual(4);
      for (const [x, y, size] of flames) {
        expect(x > 0 && x < 1 && y > 0 && y < 1, name).toBe(true);
        expect(size > 0 && size < 0.4, name).toBe(true);
      }
    }
  });

  it("takes the colour out of memories and leaves most paintings still", () => {
    expect([...painted].filter(isMemory).every((name) => livingOf(name) === "memory")).toBe(true);
    expect([...painted].filter(comesAlive).length).toBeLessThan(painted.size / 2);
  });

  it("never lets the day come back before the sun is covered", () => {
    expect(ECLIPSE["s8-rite-dusk"]![1]!).toBeLessThanOrEqual(ECLIPSE["s8-rite-covered"]![1]!);
    expect(ECLIPSE["s8-rite-covered"]![6]).toBe(1);
  });
});
