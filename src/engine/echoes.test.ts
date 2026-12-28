import { describe, expect, it } from "vitest";
import { resolveParagraphs } from "@/content/finale";
import { kilnsParagraphs } from "@/content/kilns";
import { SCENE_BY_ID } from "@/content/scenes";
import { createInitialState } from "./state";
import type { GameState } from "./types";

const read = (sceneId: string, patch: Partial<GameState>) =>
  resolveParagraphs(SCENE_BY_ID[sceneId]!, { ...createInitialState(), ...patch }).join("\n");

/** A choice must be felt later: each pair names the route and the line it earns. */
describe("later scenes remember the choice", () => {
  it.each([
    ["seat_road", { flags: ["met_alden", "told_alden"] }, "Оглеждахме се и за командира ти"],
    ["seat_road", { flags: ["met_alden", "withheld"] }, "Така и не ми каза защо тръгна с нас"],
    ["seat_road", { flags: ["met_alden", "saw_mark"] }, "прясно издялан"],
    ["seat_road", { flags: ["told_column"] }, "сигурно ги е предупредил"],
    ["seat_road", { flags: ["stayed_silent"] }, "Добре, че премълча"],
    ["seat_road", { flags: ["lied_only_brenor"] }, "Добре, че не каза"],
    ["brenor_talk", { visited: ["land_low"] }, "А той каза, че било животно"],
    ["brenor_talk", { visited: ["land_high"] }, "А ти ял ли си?"],
    ["land_fork", { flags: ["escort_scattered"] }, "Телата на Лорин и Хален"],
    ["finale_end", { flags: ["brenor_freed", "escort_scattered"] }, "при близките на Лорин"],
    ["finale_end", { visited: ["c1a"] }, "Връщам ти го цял"],
    ["finale_end", { visited: ["c1b_reunion"] }, "Тарен пак ми краде хляба"],
    ["finale_end", { visited: ["c1c_escape"] }, "Не успях да ги изведа"],
  ] as [string, Partial<GameState>, string][])("%s %j", (sceneId, patch, line) => {
    expect(read(sceneId, patch)).toContain(line);
    expect(read(sceneId, {})).not.toContain(line);
  });

  it("raises the alarm at the kilns only when Sevar was bound", () => {
    const at = (id: string) => kilnsParagraphs({ ...createInitialState(), visited: ["b3b_rework", id] }).join("\n");
    expect(at("b3b_bind_sevar")).toContain("Намерихме Севар вързан");
    expect(at("b3b_release_sevar")).not.toContain("Намерихме Севар вързан");
  });

  it.each(["c1b_armory", "c2b_captive", "c3b_armory"])("Alden does not ask what he heard in %s", (id) => {
    const patch = { flags: ["met_alden", "withheld"], visited: [id] };
    expect(read("seat_road", patch)).toContain("Трябваше да кажеш и на моите");
    expect(read("seat_road", patch)).not.toContain("Така и не ми каза");
    expect(read("bank_after", patch)).not.toContain("не си им казал");
  });

  it("does not blame Malek for the guard once he is dead", () => {
    expect(read("seat_road", { flags: ["told_column", "malek_dead"] })).not.toContain("сигурно ги е предупредил");
  });

  it("keeps the question last after Brenor's extra lines", () => {
    expect(read("brenor_talk", { visited: ["land_low"] })).toMatch(/Какво ще попиташ\?$/);
  });
});
