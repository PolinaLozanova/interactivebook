import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EndingGalleryEntries } from "@/components/book/EndingGalleryButton";
import { clearStorage, SAVE_KEY } from "./persistence";
import { ENDING_ARCHIVE_KEY, endingForState, loadEndingArchive, rememberEnding } from "./endingArchive";
import { isGraveEnding } from "./reading";
import { createInitialState } from "./state";

const finish = (...flags: string[]) => ({ ...createInitialState(), sceneId: "finale_end", flags });

afterEach(() => vi.unstubAllGlobals());

describe("ending archive (separate from the current playthrough)", () => {
  it("recognizes the existing major final outcomes and an actual defeat", () => {
    expect(endingForState(finish("vael_killed", "vael_human"))).toBe("mortal");
    expect(endingForState(finish("vael_killed"))).toBe("spirit");
    expect(endingForState(finish("vael_spared", "edran_cut"))).toBe("spared");
    expect(endingForState(finish("spirit_kept"))).toBe("retreat");
    expect(endingForState({ ...createInitialState(), sceneId: "bank_death", health: 0 })).toBe("defeat");
    expect(endingForState({ ...createInitialState(), sceneId: "vael_death", health: 0 })).toBe("defeat");
  });

  it("does not reveal unfinished or unclassified outcomes", () => {
    expect(endingForState(createInitialState())).toBeNull();
    expect(endingForState({ ...createInitialState(), sceneId: "finale_stance", flags: ["vael_human"] })).toBeNull();
    expect(endingForState(finish())).toBeNull();
  });

  it("deduplicates across reloads and does not change or clear the ordinary save", () => {
    const data = new Map<string, string>([[SAVE_KEY, "current game"]]);
    vi.stubGlobal("window", { localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    } });
    const first = finish("vael_killed", "vael_human");
    const before = JSON.stringify(first);
    expect(rememberEnding(first, [])).toEqual(["mortal"]);
    expect(JSON.stringify(first)).toBe(before);
    expect(data.get(SAVE_KEY)).toBe("current game");
    expect(rememberEnding(first, loadEndingArchive())).toEqual(["mortal"]);
    expect(rememberEnding(finish("spirit_kept"), [])).toEqual(["mortal", "retreat"]);
    clearStorage();
    expect(loadEndingArchive()).toEqual(["mortal", "retreat"]);
    expect(rememberEnding(createInitialState(), loadEndingArchive())).toEqual(["mortal", "retreat"]);
  });

  it("ignores malformed and unknown archive values", () => {
    const getItem = vi.fn().mockReturnValueOnce("not JSON").mockReturnValueOnce('["spared","unknown","spared",null,"__proto__"]');
    vi.stubGlobal("window", { localStorage: { getItem } });
    expect(loadEndingArchive()).toEqual([]);
    expect(loadEndingArchive()).toEqual(["spared"]);
    expect(getItem).toHaveBeenCalledWith(ENDING_ARCHIVE_KEY);
  });

  it("keeps undiscovered titles and summaries out of the gallery markup", () => {
    const empty = renderToStaticMarkup(createElement(EndingGalleryEntries, { endings: [] }));
    expect(empty).toContain("Все още няма открити краища.");
    const found = renderToStaticMarkup(createElement(EndingGalleryEntries, { endings: ["spared"] }));
    expect(found).toContain("Оставен жив");
    expect(found).not.toContain("Угасналата сила");
    expect(found).not.toContain("Цената на оцеляването");
    expect(found).not.toContain("Недовършен път");
    expect(found).not.toContain("Смъртен до края");
  });
});

describe("the last screen", () => {
  const at = (sceneId: string, flags: string[] = []) => isGraveEnding({ ...createInitialState(), sceneId, flags });

  it.each(["land_death", "bank_death", "cell_death", "edrian_death", "vael_death"])("stays quiet after %s", (id) => {
    expect(at(id)).toBe(true);
  });

  it.each([
    [["spirit_kept", "brenor_freed"], true],
    [["vael_killed", "brenor_inside", "rite_open"], true],
    [["vael_killed", "brenor_inside", "rite_failed"], true],
    [["vael_killed", "brenor_inside", "rite_failed", "seal_delayed"], false],
    [["vael_killed", "brenor_inside", "brenor_refused", "rite_failed"], false],
    [["vael_killed", "brenor_inside", "edran_cut"], false],
    [["vael_killed", "brenor_freed", "rite_failed"], false],
    [["vael_spared", "vael_human", "brenor_freed"], false],
  ])("weighs the finale by its outcome: %j", (flags, grave) => {
    expect(at("finale_end", flags)).toBe(grave);
  });

  it("is not reached before an ending", () => {
    expect(at("rite")).toBe(false);
  });
});
