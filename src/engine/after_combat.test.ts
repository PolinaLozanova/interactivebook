import { describe, expect, it } from "vitest";
import { SCENE_BY_ID } from "@/content/scenes";
import { cursorAfterCombat } from "./encounter";
import { reduce } from "./game";
import { beatPages } from "./beats";
import { indexForCursor } from "./pages";
import { blocksForScene, buildStream, stateForReread } from "./reading";
import { startBossEncounter } from "./encounter";
import { createInitialState } from "./state";
import type { GameState } from "./types";

function duel(sceneId: "edrian" | "rite_edrian" | "vael", flags: string[] = []): GameState {
  const base = createInitialState();
  return startBossEncounter({
    ...base,
    sceneId,
    visited: ["prologue", sceneId],
    flags,
    equipmentConfirmed: true,
  });
}

function fight(state: GameState, win: boolean): GameState {
  let next = state;
  for (let step = 0; step < 60 && next.encounter?.phase === "combat"; step += 1) {
    const faces = win ? [0.99, 0.01] : [0.01, 0.99];
    let at = 0;
    next = reduce(next, { type: "encounterBegin" });
    next = reduce(next, { type: "encounterAdvance" });
    next = reduce(next, { type: "encounterSelect", guardId: "g1" });
    next = reduce(next, { type: "encounterResolve", random: () => faces[at++ % 2]! });
  }
  return next;
}


function pageAfter(before: GameState, after: GameState): string {
  const cursor = cursorAfterCombat(before, after)!;
  const pages = beatPages(buildStream(after), 300);
  return pages[indexForCursor(pages, cursor.sceneId, cursor.blockId, cursor.word)]!.blocks
    .map((block) => ("text" in block ? block.text : "")).join(" ");
}

describe("the page after a duel", () => {
  it.each([
    ["edrian", true, "edrian_down"],
    ["edrian", false, "edrian_death"],
    ["rite_edrian", true, "rite_cut"],
    ["rite_edrian", false, "edrian_death"],
    ["vael", false, "vael_death"],
  ] as const)("%s, won: %s, goes to %s", (scene, win, expected) => {
    const before = fight(duel(scene), win);
    const after = reduce(before, { type: "encounterReveal" });
    expect(cursorAfterCombat(before, after)).toEqual({ sceneId: expected, blockId: "p:0", word: 0 });
  });

  it("opens on what happened, not on the challenge before the fight", () => {
    const before = fight(duel("edrian"), true);
    const page = pageAfter(before, reduce(before, { type: "encounterReveal" }));
    expect(page).toContain("пада на коляно");
    expect(page).not.toContain("Махни се от проклетия ковчег");
  });

  it("follows a retreat too", () => {
    const before = duel("edrian");
    const begun = reduce(before, { type: "encounterBegin" });
    const after = reduce(begun, { type: "encounterRetreat" });
    expect(after.visited).toContain("edrian_left");
    expect(cursorAfterCombat(begun, after)?.sceneId).toBe("edrian_left");
  });

  it("opens after the mark of the fight in every earlier fight", () => {
    const fights: GameState[] = [];
    for (const start of ["a1", "c1", "c1a", "c2a"]) {
      const first: GameState = {
        ...createInitialState(), sceneId: start, visited: ["prologue", start], equipmentConfirmed: true,
        inventory: { smoke_vial: 1, fire_mix: 1, rope_hook: 1, leg_trap: 1, lockpicks: 1 },
      };
      const queue = [first];
      for (let depth = 0; depth < 3; depth += 1) {
        for (const state of queue.splice(0)) {
          for (const choice of SCENE_BY_ID[state.sceneId]?.choices ?? []) {
            const next = reduce(state, { type: "choose", choiceId: choice.id });
            if (next === state) continue;
            if (next.encounter) fights.push(next);
            else queue.push(next);
          }
        }
      }
    }
    expect(new Set(fights.map((state) => state.encounter!.id)).size).toBeGreaterThanOrEqual(3);
    let checked = 0;
    for (const begun of fights) {
      const done = fight(reduce(begun, { type: "encounterDeren", random: () => 0.99 }), true);
      if (done.encounter?.phase !== "victory" && done.encounter?.phase !== "defeat") continue;
      const after = reduce(done, { type: "encounterReveal" });
      const cursor = cursorAfterCombat(done, after)!;
      if (!cursor.blockId.startsWith("p:")) continue;
      const blocks = blocksForScene(SCENE_BY_ID[cursor.sceneId]!, stateForReread(after, cursor.sceneId));
      const at = blocks.findIndex((block) => block.id === `${cursor.sceneId}:${cursor.blockId}`);
      expect(at, `${done.encounter.id} ${done.encounter.branch}`).toBeGreaterThan(-1);
      if (cursor.sceneId === done.encounter.id) {
        expect(at).toBeGreaterThan(blocks.findIndex((block) => block.kind === "encounter"));
      }
      checked += 1;
    }
    expect(checked).toBeGreaterThanOrEqual(3);
  });
});
