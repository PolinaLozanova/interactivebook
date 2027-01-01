import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import { KILNS_TEXT } from "@/content/kilns";
import { diaryChapters } from "./diary";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import { buildStream } from "./reading";
import { storyCheckResult } from "./transitions";
import type { GameState } from "./types";

function startC1b() {
  let state = legacyRouteFixture("choose_c");
  for (const item of CATALOG.slice(0, 6)) {
    state = reduce(state, { type: "draft", itemId: item.id, delta: 1 });
  }
  state = reduce(state, { type: "confirmLoadout" });
  state = reduce(state, { type: "choose", choiceId: "c1" });
  return reduce(state, { type: "choose", choiceId: "c1b" });
}

function roll(state: GameState, face: number) {
  return reduce(state, {
    type: "storyCheck",
    sceneId: state.sceneId,
    random: () => (face - 1) / 6,
  });
}

function reload(state: GameState) {
  const parsed = parseSave(JSON.stringify(serialize(state)));
  expect(parsed).not.toBeNull();
  return parsed!.state;
}

function paragraphs(state: GameState, sceneId?: string) {
  return buildStream(state).flatMap((block) =>
    block.kind === "paragraph" && (!sceneId || block.sceneId === sceneId)
      ? [block.text]
      : [],
  );
}

function expectOutcomeWithoutRollMarker(state: GameState, checkId: string, outcomeId: string) {
  const stream = buildStream(state);
  expect(stream.some((block) => block.id === `${checkId}:choices`)).toBe(false);
  const outcome = stream.findIndex((block) => block.sceneId === outcomeId);
  expect(outcome).toBeGreaterThan(0);
  expect(stream[outcome - 1]?.sceneId).toBe(checkId);
  expect(stream[outcome]).toMatchObject({ kind: "paragraph", sceneId: outcomeId });
}

describe("C1b escape through the armory", () => {
  it.each([[4, 6], [6, 1], [1, 4], [3, 3]])(
    "commits store %i and tower %i once, and joins the shared kiln yard",
    (store, tower) => {
      const before = startC1b();
      expect(before.sceneId).toBe("c1b");
      expect(buildStream(before).some((block) => block.id === "c1b:choices")).toBe(true);
      let state = reload(roll(before, store));
      expect(storyCheckResult(state, "c1b")).toBe(store);
      expectOutcomeWithoutRollMarker(state, "c1b", store >= 4 ? "c1b_store_high" : "c1b_store_low");
      expect(state.sceneId).toBe("c1b_tower");
      expect(state.visited).toContain("c1b_work_clothes");
      expect(state.health).toBe(before.health - (store < 4 ? 3 : 0));
      expect(state.visited).toContain(store >= 4 ? "c1b_store_high" : "c1b_store_low");
      expect(state.questItems).not.toContain("kitchen_knife");
      state = reduce(state, { type: "readingProgress", sceneId: "c1b", blockId: "choices" });
      expect(reduce(state, { type: "storyCheck", sceneId: "c1b", random: () => 0 })).toBe(state);

      state = reload(reduce(state, { type: "readingProgress", sceneId: "c1b_tower", blockId: "p:0" }));
      expect(state.sceneId).toBe("c1b_tower");
      expect(buildStream(state).at(-1)?.id).toBe("c1b_tower:choices");
      expect(state.questItems).toContain("kitchen_knife");
      const towerHealth = state.health;
      state = reload(roll(state, tower));
      expect(storyCheckResult(state, "c1b_tower")).toBe(tower);
      expectOutcomeWithoutRollMarker(state, "c1b_tower", tower >= 4 ? "c1b_tower_high" : "c1b_tower_low");
      expect(state.sceneId).toBe("kilns_guard");
      expect(state.visited).toContain("c1b_guard");
      expect(state.visited).toContain("c1b_armory");
      expect(state.visited).toContain("c1b_escape");
      expect(state.encounter).toBeNull();
      expect(state.health).toBe(towerHealth);
      expect(state.questItems).toContain("kitchen_knife");
      expect(state.questItems).not.toContain("armory_keys");
      expect(reduce(state, { type: "storyCheck", sceneId: "c1b_tower" })).toBe(state);

      state = reload(reduce(state, { type: "readingProgress", sceneId: "c1b_armory", blockId: "p:0" }));
      expect(state.questItems).not.toContain("kitchen_knife");
      expect(state.questItems).toContain("armory_keys");
      const armory = paragraphs(state, "c1b_armory");
      const mineCallback = armory.findIndex((text) => text.includes("Долу си видял"));
      if (tower < 4) {
        expect(mineCallback).toBeGreaterThan(0);
        expect(armory[mineCallback + 1]).toBe(
          "— Добре — казваш. — Ще говорим, като се измъкнем. А Орвен? Защо него не са го заключили?",
        );
        expect(paragraphs(state, "c1b_tower_low").join(" ")).toContain("връщате с празните кошове");
      } else {
        expect(mineCallback).toBe(-1);
        expect(state.visited).not.toContain("c1b_tower_low");
      }
      expect(paragraphs(state, "c1b_guard")).toContain("Приближаваш с празния кош.");

      state = reload(reduce(state, { type: "readingProgress", sceneId: "c1b_escape", blockId: "p:0" }));
      expect(state.sceneId).toBe("kilns_guard");
      expect(state.questItems).toEqual(before.questItems);
      expect(reduce(state, { type: "readingProgress", sceneId: "c1b_tower", blockId: "p:0" })).toBe(state);
      expect(state.inventory).toEqual(before.inventory);
      expect(state.health).toBe(towerHealth);
      expect(state.encounter).toBeNull();
      expect(state.decisions.filter(({ choiceId }) => choiceId === "c1b")).toHaveLength(1);
      expect(paragraphs(state, "kilns").slice(0, 2)).toEqual([
        KILNS_TEXT.river,
        KILNS_TEXT.appearFirst,
      ]);
      expect(paragraphs(state, "c1b_escape").join(" ")).toContain("тръгваш пеша след тях");
      expect(paragraphs(state, "c1b_escape").join(" ")).toContain("вземаш оставения в прохода кош");
      const secrets = /братството|под прикритие|реликвата|съпругата|мисията|Ваел/iu;
      expect(paragraphs(state).join(" ")).not.toMatch(secrets);
      const diary = diaryChapters(state).flatMap((chapter) => chapter.entries);
      expect(diary.find((entry) => entry.choiceId === "c1b")?.summary).toBe("Ще потърсиш път през двора към старата оръжейна и Алден.");
      expect(JSON.stringify(diary)).not.toMatch(secrets);
    },
  );

  it.each([1, 2, 3])("ends at defeat on a low roll from %i life", (health) => {
    const state = reload(roll({ ...startC1b(), health }, 3));
    expect(state.sceneId).toBe("c1b_store_defeat");
    expect(state.health).toBe(0);
    expect(paragraphs(state)).toContain("Поражение.");
    expect(state.visited).not.toContain("c1b_reunion");
    expect(state.questItems).not.toContain("kitchen_knife");
    expect(state.encounter).toBeNull();
    expect(reduce(state, { type: "advance" })).toBe(state);
    expect(reduce(state, { type: "storyCheck", sceneId: "c1b" })).toBe(state);
  });
});
