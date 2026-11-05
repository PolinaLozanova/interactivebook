import { describe, expect, it } from "vitest";
import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { validateContent } from "./validation";
import {
  occupiedSlots,
  changeDraft,
  canConfirmLoadout,
  addItem,
  consume,
  heal,
} from "./inventory";
import { reduce } from "./game";
import { revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";
import { serialize, readSave, parseSave } from "./persistence";
import { resolveAttack } from "./combat";

function playToQuestion() {
  let state = createInitialState();
  state = reduce(state, { type: "continue" });
  state = reduce(state, { type: "continue" });
  state = reduce(state, { type: "continue" });
  return state;
}

function packSix(state: ReturnType<typeof createInitialState>) {
  let next = state;
  for (const item of CATALOG.slice(0, 6)) {
    next = reduce(next, { type: "draft", itemId: item.id, delta: 1 });
  }
  return reduce(next, { type: "confirmLoadout" });
}

describe("content", () => {
  it("has no broken scene links or unknown items", () => {
    const issues = validateContent().filter((issue) => issue.level === "error");
    expect(issues).toEqual([]);
  });
});

describe("linear reveal", () => {
  it("opens the full written chapter through the last question", () => {
    const opened = revealLinearContinuations(createInitialState());
    expect(opened.visited).toEqual([
      "ch1_yard",
      "ch1_infirmary",
      "ch1_poison",
      "ch1_last_question",
    ]);
    expect(opened.sceneId).toBe("ch1_last_question");
    expect(opened.questItems).toContain("brenor_clasp");
  });

  it("assembles each question's answer and briefing before the warehouse", () => {
    const routes = [
      ["ask_where", "route_a_last_words", "route_a_briefing"],
      ["ask_who", "route_b_last_words", "route_b_briefing"],
      ["ask_entry", "route_c_last_words", "route_c_briefing"],
    ] as const;
    for (const [choiceId, answer, briefing] of routes) {
      let state = playToQuestion();
      state = reduce(state, { type: "choose", choiceId });
      expect(state.visited).toEqual(
        expect.arrayContaining([answer, briefing]),
      );
      expect(state.visited).toContain("fortress_equipment");
      expect(state.sceneId).toBe("fortress_equipment");
      expect(state.visited.some((id) => id.startsWith("route_") && id !== answer && id !== briefing)).toBe(
        false,
      );
    }
  });
});

describe("chapter 1", () => {
  it("awards the clasp once and keeps it after refresh-like re-entry", () => {
    let state = createInitialState();
    expect(state.questItems).toContain("brenor_clasp");
    const again = reduce(state, { type: "continue" });
    expect(again.questItems.filter((id) => id === "brenor_clasp")).toHaveLength(1);
  });

  it("commits only one last question and selects the matching route", () => {
    let state = playToQuestion();
    expect(state.sceneId).toBe("ch1_last_question");
    state = reduce(state, { type: "choose", choiceId: "ask_who" });
    expect(state.selectedRoute).toBe("b");
    expect(state.visited).toContain("route_b_last_words");
    expect(state.visited).toContain("route_b_briefing");
    expect(state.visited).toContain("fortress_equipment");
    expect(state.sceneId).toBe("fortress_equipment");
    const blocked = reduce(state, { type: "choose", choiceId: "ask_where" });
    expect(blocked.selectedRoute).toBe("b");
    expect(blocked.sceneId).toBe("fortress_equipment");
    const replay = reduce(
      { ...state, sceneId: "ch1_last_question" },
      { type: "choose", choiceId: "ask_where" },
    );
    expect(replay.selectedRoute).toBe("b");
    expect(replay.sceneId).toBe("ch1_last_question");
  });
});

describe("equipment", () => {
  it("requires exactly six items, including duplicates, then departs once", () => {
    let state = playToQuestion();
    state = reduce(state, { type: "choose", choiceId: "ask_where" });
    expect(state.visited).toContain("route_a_last_words");
    expect(state.visited).toContain("route_a_briefing");
    expect(state.visited).not.toContain("route_b_last_words");
    expect(state.sceneId).toBe("fortress_equipment");
    expect(state.questItems).toContain("fortress_map");
    expect(state.questItems).not.toContain("cooperation_order");

    state = reduce(state, { type: "draft", itemId: "herbal_kit", delta: 3 });
    state = reduce(state, { type: "draft", itemId: "rope_hook", delta: 3 });
    expect(occupiedSlots(state.draftLoadout)).toBe(6);
    expect(canConfirmLoadout(state.draftLoadout)).toBe(true);
    const extra = changeDraft(state.draftLoadout, "snare", 1);
    expect(occupiedSlots(extra)).toBe(6);

    state = reduce(state, { type: "confirmLoadout" });
    expect(state.equipmentConfirmed).toBe(true);
    expect(occupiedSlots(state.inventory)).toBe(6);
    expect(state.visited).toContain("route_a_depart");
    expect(state.visited).toContain("route_a_hut");
    expect(state.sceneId).toBe("route_a_hut");

    const again = reduce(state, { type: "confirmLoadout" });
    expect(occupiedSlots(again.inventory)).toBe(6);
    expect(again.sceneId).toBe("route_a_hut");
  });

  it("gives the written order only on the mill route", () => {
    let state = playToQuestion();
    state = reduce(state, { type: "choose", choiceId: "ask_who" });
    expect(state.sceneId).toBe("fortress_equipment");
    expect(state.questItems).toContain("cooperation_order");
  });
});

describe("route destinations", () => {
  it("prepares departure and the first destination together after packing", () => {
    const paths = [
      ["ask_where", "route_a_depart", "route_a_hut"],
      ["ask_who", "route_b_depart", "route_b_mill"],
      ["ask_entry", "route_c_depart", "route_c_bridge"],
    ] as const;
    for (const [choiceId, depart, destination] of paths) {
      let state = playToQuestion();
      state = reduce(state, { type: "choose", choiceId });
      state = reduce(state, { type: "advance" });
      state = packSix(state);
      expect(state.visited).toEqual(expect.arrayContaining([depart, destination]));
      expect(state.sceneId).toBe(destination);
    }
  });
});

describe("unwritten continuations", () => {
  it("marks hut choices as unwritten and does not invent a destination", () => {
    const hut = SCENE_BY_ID.route_a_hut;
    expect(hut?.choices?.every((choice) => choice.unwritten)).toBe(true);
    let state = playToQuestion();
    state = reduce(state, { type: "choose", choiceId: "ask_where" });
    state = reduce(state, { type: "advance" });
    state = packSix(state);
    expect(state.sceneId).toBe("route_a_hut");
    state = reduce(state, { type: "choose", choiceId: "a1" });
    expect(state.sceneId).toBe("continuation_unwritten");
    expect(state.unwrittenChoice?.id).toBe("a1");
    expect(occupiedSlots(state.inventory)).toBe(6);
  });
});

describe("persistence", () => {
  it("restores scene, route and inventory without duplicating awards", () => {
    let state = playToQuestion();
    state = reduce(state, { type: "choose", choiceId: "ask_entry" });
    state = reduce(state, { type: "advance" });
    state = packSix(state);
    const raw = JSON.stringify(serialize(state));
    const loaded = readSave(raw);
    expect(loaded?.sceneId).toBe("route_c_bridge");
    expect(loaded?.selectedRoute).toBe("c");
    expect(loaded?.equipmentConfirmed).toBe(true);
    expect(loaded?.questItems.filter((id) => id === "brenor_clasp")).toHaveLength(1);
    expect(readSave("{not json")).toBeNull();
  });

  it("migrates version 1 saves without discarding progress", () => {
    const state = createInitialState();
    const raw = JSON.stringify({
      version: 1,
      savedAt: "2026-01-01T00:00:00.000Z",
      state,
    });
    const loaded = parseSave(raw);
    expect(loaded?.state.sceneId).toBe("ch1_yard");
    expect(loaded?.presentation.cursor.sceneId).toBe("ch1_yard");
  });
});

describe("inventory helpers", () => {
  it("enforces capacity, consumes single-use items, and heals without exceeding max", () => {
    const first = addItem({}, "rope_hook", 8);
    expect(first.ok).toBe(true);
    const over = addItem(first.ok ? first.inventory : {}, "snare", 1);
    expect(over.ok).toBe(false);

    const packed = addItem({}, "herbal_kit", 1);
    expect(packed.ok).toBe(true);
    const used = consume(packed.ok ? packed.inventory : {}, "herbal_kit");
    expect(used.ok).toBe(true);
    expect(used.ok ? occupiedSlots(used.inventory) : -1).toBe(0);
    expect(consume({}, "rope_hook").ok).toBe(false);

    expect(heal(22, 6, 24)).toBe(24);
    expect(heal(10, 4, 24)).toBe(14);
  });
});

describe("combat foundation", () => {
  it("deals two damage to the higher total and none on a tie", () => {
    const win = resolveAttack(6, 1, () => 0.99);
    expect(win.damageToEnemy).toBe(2);
    expect(win.damageToPlayer).toBe(0);
    const tie = resolveAttack(6, 6, () => 0);
    expect(tie.damageToEnemy).toBe(0);
    expect(tie.damageToPlayer).toBe(0);
  });
});
