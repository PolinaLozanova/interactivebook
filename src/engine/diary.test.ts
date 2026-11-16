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
        label: "Ще останеш до вратата. — Продължи към глава 9.",
        diary: "Останах до вратата.",
      }),
    ).toBe("Останах до вратата.");
    expect(
      diarySummary({
        id: "stay",
        label: "Избран отговор: Ще останеш до вратата. — Продължи към глава 9.",
      }),
    ).toBe("Ще останеш до вратата.");
  });

  it("names scenes without chapter codes", () => {
    expect(diaryEntryTitle(SCENE_BY_ID.a1!)).toBe("Човекът в избата");
    expect(diaryEntryTitle(SCENE_BY_ID.b2!)).toBe("Разговор с писаря");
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
    expect(chapters.map((chapter) => chapter.title)).toEqual([
      "Първа глава",
      "По следите на пленниците",
    ]);
    const fork = chapters[0]?.entries[0];
    expect(fork?.fork).toBe(true);
    expect(fork?.title).toBe("Вестта");
    expect(fork?.summary).toBe("„Видя ли Бренор след боя?“");
    expect(fork?.summary).not.toContain("Избран отговор");
    expect(fork?.summary).not.toContain("Продължи към");
    expect(fork?.untaken.map((path) => path.label)).toEqual([
      "„Кой ви нападна?“",
      "„Как да вляза в поста незабелязано?“",
    ]);
    expect(chapters[1]?.entries[0]?.title).toBe("Ловната хижа");
    expect(JSON.stringify(chapters)).not.toMatch(/[АБВ]\d[абв]?/u);
  });

  it("does not stamp a locked or already answered choice", () => {
    const open = createInitialState();
    expect(choiceWillCommit(open, "choose_a")).toBe(true);
    expect(choiceWillCommit(open, "missing")).toBe(false);
    const answered = {
      ...open,
      decisions: [{ sceneId: "prologue", choiceId: "choose_a" }],
    };
    expect(choiceWillCommit(answered, "choose_b")).toBe(false);
  });
});
