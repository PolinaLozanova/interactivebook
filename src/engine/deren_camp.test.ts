import { describe, expect, it } from "vitest";
import { SCENE_BY_ID } from "@/content/scenes";
import { choicesForScene } from "./c1a_choices";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import { buildStream, decisionWeight, isChoicePrompt, revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";
import type { GameState } from "./types";

const topics = ["father", "wheels", "home"] as const;
const choose = (state: GameState, choiceId: string) => reduce(state, { type: "choose", choiceId });
const choiceIds = (state: GameState) => choicesForScene(state, state.sceneId).map((choice) => choice.id);
const prose = (state: GameState, sceneId: string) => buildStream(state).flatMap((block) =>
  block.sceneId === sceneId && block.kind === "paragraph" ? [block.text] : []);
function pace(withDeren: boolean): GameState {
  return {
    ...createInitialState(), sceneId: "path_pace", visited: ["path_pace"],
    flags: withDeren ? ["deren_with"] : [], selectedRoute: "a", equipmentConfirmed: true,
    questItems: ["brenor_clasp"],
  };
}
const companion = () => choose(pace(true), "path_camp_deren");

describe("optional Deren camp conversation", () => {
  it("only offers the conversation during a companion camp; the lone and rush routes are unchanged", () => {
    const lone = pace(false);
    expect(choiceIds(lone)).toEqual(["path_camp", "path_rush"]);
    expect(choose(lone, "path_camp_deren")).toEqual(lone);
    const camp = choose(lone, "path_camp");
    expect(camp.sceneId).toBe("path_meet");
    expect(camp.visited).not.toContain("path_camp_deren");
    expect(choiceIds(pace(true))).toEqual(["path_camp_deren", "path_rush"]);
    expect(choose(pace(true), "path_rush").visited).not.toContain("path_camp_deren");
    expect(companion().sceneId).toBe("path_camp_deren");
    expect(isChoicePrompt("Какво ще го попиташ?")).toBe(true);
    expect(isChoicePrompt("Какво още ще го попиташ?")).toBe(true);
  });

  it("can decline all questions and preserves the original overnight prose", () => {
    const camp = companion();
    const next = choose(camp, "camp_deren_ask_rest");
    expect(next.sceneId).toBe("path_meet");
    expect(prose(next, "camp_deren_rest")).toEqual(SCENE_BY_ID.path_camp!.paragraphs.slice(2));
    expect(next.flags).toEqual(camp.flags);
    expect(next.inventory).toEqual(camp.inventory);
    expect(next.health).toBe(camp.health);
  });

  it.each(topics)("allows exactly the two remaining topics after %s, or stopping", (topic) => {
    const camp = companion();
    const first = choose(camp, `camp_deren_ask_${topic}`);
    expect(first.sceneId).toBe(`camp_deren_first_${topic}`);
    expect(decisionWeight(first.sceneId)).toBe("micro");
    expect(choiceIds(first)).toEqual([
      ...topics.filter((other) => other !== topic).map((other) => `camp_deren_after_${topic}_${other}`),
      `camp_deren_after_${topic}_rest`,
    ]);
    expect(choose(first, `camp_deren_after_${topic}_${topic}`)).toEqual(first);
    expect(choose(first, `camp_deren_after_${topic}_rest`).sceneId).toBe("path_meet");
    const saved = parseSave(JSON.stringify(serialize(first)))!;
    expect(choiceIds(saved.state)).toEqual(choiceIds(first));
    for (const other of topics.filter((candidate) => candidate !== topic)) {
      const second = choose(saved.state, `camp_deren_after_${topic}_${other}`);
      expect(second.sceneId).toBe("path_meet");
      expect(second.visited).toContain(`camp_deren_second_${other}`);
      expect(second.visited.filter((id) => id.startsWith("camp_deren_second_")).length).toBe(1);
      expect(second.flags).toEqual(camp.flags);
      expect(second.inventory).toEqual(camp.inventory);
      expect(second.questItems).toEqual(camp.questItems);
      expect(second.health).toBe(camp.health);
      expect(prose(second, "camp_deren_rest")).toEqual(SCENE_BY_ID.path_camp!.paragraphs.slice(2));
      expect(prose(second, "path_meet")).toEqual(prose(choose(camp, "camp_deren_ask_rest"), "path_meet"));
    }
  });

  it("preserves a previous save where Deren had already camped under the old scene ID", () => {
    const legacy = { ...pace(true), sceneId: "path_meet", visited: ["path_pace", "path_camp", "path_meet"],
      flags: ["deren_with", "camped", "saw_mark"],
      decisions: [{ sceneId: "path_pace", choiceId: "path_camp" }] };
    const raw = { ...serialize(legacy), contentVersion: "2026-12-18-route-review" };
    const restored = parseSave(JSON.stringify(raw))!;
    expect(restored.state.visited).toEqual(legacy.visited);
    expect(choicesForScene(restored.state, "path_pace").map((choice) => choice.id)).toEqual(["path_camp", "path_rush"]);
    expect(revealLinearContinuations(restored.state).sceneId).toBe("path_meet");
  });

  it("does not run older route cursor migrations on the immediately previous edition", () => {
    const state = createInitialState();
    const cursor = { sceneId: "prologue", blockId: "p:12", word: 3 };
    const raw = { ...serialize(state, { cursor, fontScale: 100 }), contentVersion: "2026-12-18-route-review" };
    expect(parseSave(JSON.stringify(raw))?.presentation.cursor).toEqual(cursor);
  });
});
