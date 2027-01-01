import { describe, expect, it } from "vitest";
import { CATALOG, BASE_GEAR, QUEST_ITEMS } from "./items";
import { FILM_SCENES, foePicture, HERO_PICTURE, itemPicture, pictureSrc } from "./film";

const files = import.meta.glob("/public/images/**/*.{webp,png}");
const there = (src: string) => `/public${src}` in files;

describe("the pictures of the phone story", () => {
  it("has a file behind every scene, cue, foe and thing", () => {
    const names = Object.values(FILM_SCENES).flatMap((scene) => [scene.opening, ...(scene.cues ?? []).map((cue) => cue[1])]);
    const foes = ["a1a", "c1a", "edrian", "rite_edrian", "vael"].flatMap((id) => [foePicture({ id }, "g1"), foePicture({ id }, "g2")]);
    const missing = [...names, ...foes, foePicture({ id: "vael", bossKind: "vael_spirit" }, "g1"), HERO_PICTURE,
      "welcome-chaos", "world", "fog", "mist", "names-book", "unmet-table", "unmet-candles", "ending-gate"]
      .filter((name): name is string => Boolean(name))
      .filter((name) => !there(pictureSrc(name)));
    expect([...new Set(missing)]).toEqual([]);
    const things = [...CATALOG, ...BASE_GEAR, ...QUEST_ITEMS].map((item) => item.id);
    expect(things.filter((id) => !there(itemPicture(id)))).toEqual([]);
  });
});
