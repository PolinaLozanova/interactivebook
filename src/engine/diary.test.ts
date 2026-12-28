import { describe, expect, it } from "vitest";
import { SCENE_BY_ID } from "@/content/scenes";
import { createInitialState } from "./state";
import {
  choiceWillCommit,
  diaryChapters,
  diaryEntryTitle,
  diarySummary,
} from "./diary";

describe("diary", () => {
  it("prefers an authored line and otherwise uses the choice without the route", () => {
    expect(
      diarySummary({
        id: "stay",
        label: "Ще останеш до вратата. - Продължи към глава 9.",
        diary: "Останах до вратата.",
      }, true),
    ).toBe("Останах до вратата.");
    expect(diarySummary({ id: "stay", label: "Ще останеш до вратата.", diary: "Останах до вратата." }))
      .toBe("Ще останеш до вратата.");
    expect(
      diarySummary({
        id: "stay",
        label: "Избран отговор: Ще останеш до вратата. - Продължи към глава 9.",
      }),
    ).toBe("Ще останеш до вратата.");
  });

  it("names scenes without chapter codes", () => {
    expect(diaryEntryTitle(SCENE_BY_ID.a1!)).toBe("Човекът в избата");
    expect(diaryEntryTitle({ ...SCENE_BY_ID.b2_sevar!, title: "Б2 · Разговор с писаря" })).toBe("Разговор с писаря");
    expect(diaryEntryTitle(SCENE_BY_ID.c1!)).not.toMatch(/[АБВ]\d/u);
  });

  it("groups a committed fork and lists the paths not taken", () => {
    const state = {
      ...createInitialState(),
      visited: ["prologue", "a_briefing", "a_equipment", "a_arrival"],
      decisions: [
        { sceneId: "prologue", choiceId: "choose_a" },
        { sceneId: "a_arrival", choiceId: "a1" },
      ],
    };
    const chapters = diaryChapters(state);
    expect(chapters).toHaveLength(1);
    expect(chapters[0]?.entries[0]?.title).toBe("Ловната хижа");
    expect(JSON.stringify(chapters)).not.toMatch(/Видя ли Бренор|Продължи към|[АБВ]\d[абв]?/u);
  });

  it("lists only the paths that were open when the reader chose at the rite", () => {
    const state = {
      ...createInitialState(),
      visited: ["prologue", "rite", "rite_edrian", "rite_cut", "finale_stance"],
      flags: ["edran_cut"],
      decisions: [
        { sceneId: "prologue", choiceId: "choose_a" },
        { sceneId: "rite", choiceId: "rite_strike" },
      ],
    };
    const paths = diaryChapters(state)
      .flatMap((chapter) => chapter.entries)
      .find((entry) => entry.sceneId === "rite")?.paths.map((path) => path.id);
    expect(paths).toContain("rite_strike");
    expect(paths).not.toContain("rite_already_cut");
  });

  it("does not stamp the retired question or an already answered choice", () => {
    const open = createInitialState();
    expect(choiceWillCommit(open, "choose_a")).toBe(false);
    const arrival = { ...open, sceneId: "a_arrival" };
    expect(choiceWillCommit(arrival, "a1")).toBe(true);
    const answered = {
      ...arrival,
      decisions: [{ sceneId: "a_arrival", choiceId: "a1" }],
    };
    expect(choiceWillCommit(answered, "a2")).toBe(false);
  });
});
