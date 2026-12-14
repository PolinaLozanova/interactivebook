import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildStream } from "@/engine/reading";
import { createInitialState } from "@/engine/state";
import { clearStorage, SAVE_KEY } from "@/engine/persistence";
import { withMeets } from "./meets";
import {
  CAST_STORAGE_KEY,
  MET_STORAGE_KEY,
  applyCast,
  clearCastToOriginals,
  getResults,
  inPlace,
  isCommonPlace,
  name,
  normalizePerson,
  normalizePlace,
  prepositionFor,
  setCast,
  soundsFeminine,
} from "./cast";

afterEach(() => {
  vi.unstubAllGlobals();
  clearCastToOriginals();
});

describe("cast names", () => {
  it("normalizes people and places", () => {
    expect(normalizePerson("иван")).toBe("Иван");
    expect(normalizePerson("ИВАН ПЕТРОВ")).toBe("Иван Петров");
    expect(normalizePerson("мария-елена")).toBe("Мария-Елена");
    expect(normalizePlace("златен лъв")).toBe("Златен лъв");
    expect(normalizePlace("barDuck")).toBe("BarDuck");
  });

  it("picks в or във from the place name", () => {
    expect(prepositionFor("Ванилия")).toBe("във");
    expect(prepositionFor("Хилтън")).toBe("в");
    expect(prepositionFor("Феникс")).toBe("във");
    setCast({ varden: "Ванилия" });
    expect(inPlace()).toBe("във");
    expect(applyCast("във Варден")).toBe("във Ванилия");
    expect(applyCast("Във Варден вече знаят.")).toBe("Във Ванилия вече знаят.");
    setCast({ varden: "Хилтън" });
    expect(applyCast("във Варден")).toBe("в Хилтън");
  });

  it("keeps the original book when the fields are empty", () => {
    expect(name("kalian")).toBe("Калиан");
    expect(name("vael")).toBe("Ваел");
    expect(applyCast("Калиан вижда Бренор във Варден.")).toBe(
      "Калиан вижда Бренор във Варден.",
    );
  });

  it("renames the fortress in context while preserving derived words", () => {
    setCast({
      kalian: "Иван",
      varden: "Златен лъв",
    });
    expect(applyCast("Калианов плащ")).toBe("Калианов плащ");
    expect(applyCast("двора на крепостта Варден")).toBe("двора на крепостта Златен лъв");
    expect(applyCast("началника на Варден")).toBe("началника на Златен лъв");
    expect(applyCast("Варден удря последните ездачи.")).toBe(
      "Златен лъв удря последните ездачи.",
    );
    expect(applyCast("Калиан тръгва към Варден.")).toBe("Иван тръгва към Златен лъв.");
    setCast({ kalian: "Бренор", brenor: "Иван", varden: "Калиан" });
    expect(applyCast("Калиан и Бренор във Варден.")).toBe("Бренор и Иван в Калиан.");
    expect(applyCast("{kalian} вижда {brenor} {v_varden} {varden}.")).toBe(
      "Бренор вижда Иван в Калиан.",
    );
  });

  it("renders a place-only rename in the opening pages", () => {
    setCast({ varden: "Златен лъв" });
    const text = buildStream(createInitialState()).flatMap(
      (block) => block.kind === "paragraph" ? [block.text] : [],
    ).join(" ");
    expect(text).toContain("крепостта Златен лъв");
    expect(text).toContain("началника на Златен лъв");
    expect(text).not.toContain("Варден");
    expect(text).toContain("Бренор");
  });

  it("shows a stored tag as text", () => {
    setCast({ kalian: "<script>alert(1)</script>" });
    const html = renderToStaticMarkup(createElement("span", null, name("kalian")));
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(applyCast("Калиан")).toBe("<script>alert(1)</script>");
  });

  it("warns on a feminine ending and on a common place", () => {
    expect(soundsFeminine("мария")).toBe(true);
    expect(soundsFeminine("Никола")).toBe(false);
    expect(soundsFeminine("Иван")).toBe(false);
    expect(isCommonPlace("Вкъщи")).toBe(true);
    expect(isCommonPlace("Златен лъв")).toBe(false);
  });

  it("counts this playthrough and leaves the stored names alone", () => {
    const memory = new Map<string, string>();
    const localStorage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
      removeItem: (key: string) => {
        memory.delete(key);
      },
    };
    vi.stubGlobal("window", { localStorage });
    setCast({ ilina: "Мира" });
    memory.set(SAVE_KEY, "{\"keep\":true}");
    memory.set(MET_STORAGE_KEY, JSON.stringify(["ilina"]));
    clearStorage();
    expect(memory.has(SAVE_KEY)).toBe(false);
    expect(memory.get(CAST_STORAGE_KEY)).toContain("Мира");
    expect(memory.get(MET_STORAGE_KEY)).toContain("ilina");
    const met = withMeets({
      ...createInitialState(),
      sceneId: "a1",
      visited: ["prologue", "a1"],
    });
    expect(met.met).toContain("deren");
    expect(getResults(met.met, "finale_end").metKeys).toEqual(["deren"]);
    vi.unstubAllGlobals();
  });
});
