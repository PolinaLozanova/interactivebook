import { describe, expect, it } from "vitest";
import { GEAR_CONFISCATED_FLAG } from "@/content/items";
import { KILNS_TEXT } from "@/content/kilns";
import { choicesForScene } from "./c1a_choices";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import { buildStream } from "./reading";
import { createInitialState } from "./state";
import type { GameState } from "./types";

function choose(state: GameState, choiceId: string) {
  return reduce(state, { type: "choose", choiceId });
}

function enterTrough(antidote: number) {
  const storehouse = {
    ...createInitialState(),
    sceneId: "c2",
    visited: ["c2"],
    selectedRoute: "c" as const,
    inventory: { steel_mirror: 1, ...(antidote ? { antidote } : {}) },
    questItems: ["brenor_clasp", "fortress_map", "cooperation_order"],
  };
  return choose(storehouse, "c2b");
}

function checkKilns(state: GameState, captive: boolean) {
  expect(state.sceneId).toBe("kilns_guard");
  const stream = buildStream(state);
  const prose = stream.flatMap((block) => block.kind === "paragraph" ? [block.text] : []);
  expect(prose.filter((line) => line === KILNS_TEXT.river)).toHaveLength(1);
  expect(prose.includes(KILNS_TEXT.opening)).toBe(!captive);
  expect(prose.includes("Пазачът вдига резето. Бренор стъпва на задното стъпало и се качва при хората си. Решетката се затваря зад него. Каруцарите поемат поводите.")).toBe(true);
  expect(stream.filter((block) => block.kind === "choices" && block.sceneId === "kilns_guard")).toHaveLength(1);
  expect(stream.some((block) => block.kind === "encounter" || block.id.endsWith(":rollResult"))).toBe(false);
}

function reload(state: GameState) {
  const save = parseSave(JSON.stringify(serialize(state)));
  expect(save).not.toBeNull();
  return save!.state;
}

describe("В2б", () => {
  it("shows the item choice without a dose and rejects its activation", () => {
    const trough = enterTrough(0);
    expect(trough.sceneId).toBe("c2b");
    expect(choicesForScene(trough, "c2b")).toEqual([
      expect.objectContaining({ label: "Ще използваш противоотровата.", requires: { itemId: "antidote", qty: 1 } }),
      expect.objectContaining({ label: "Ще продължиш към дърветата." }),
    ]);
    expect(choose(trough, "c2b_antidote")).toBe(trough);
    expect(choose(trough, "c2b_captive").visited).toContain("c2b_captive");
  });

  it("spends one dose, follows the cart and reaches Orven", () => {
    const trough = enterTrough(2);
    const kilns = choose(trough, "c2b_antidote");
    expect(kilns.inventory.antidote).toBe(1);
    expect(kilns.questItems).toContain("cooperation_order");
    expect(kilns.visited).toEqual(["c2", "c2b", "c2b_antidote", "kilns", "kilns_guard"]);
    const stream = buildStream(kilns);
    expect(stream.some((block) => block.kind === "paragraph" && block.text ===
      "— Натрапник под моста! Влязъл е през оттока! Хванете го!")).toBe(true);
    expect(stream.some((block) => block.kind === "paragraph" && block.sceneId === "c2b_antidote" &&
      block.text.includes("Едва тогава разбираш къде те е довела каруцата."))).toBe(true);
    checkKilns(kilns, false);
  });

  it.each([0, 2])("restores gear after saving in captivity with %i doses", (doses) => {
    const trough = enterTrough(doses);
    const captive = reload(choose(trough, "c2b_captive"));
    expect(captive.visited).toEqual(["c2", "c2b", "c2b_captive", "c2b_escape", "kilns", "kilns_guard"]);
    const stream = buildStream(captive);
    const endOfCaptivity = stream.findIndex((block) => block.kind === "paragraph" && block.text === "— Мога.");
    expect(stream[endOfCaptivity + 1]).toMatchObject({ kind: "paragraph", sceneId: "c2b_escape" });
    expect(captive.inventory).toEqual({});
    expect(captive.confiscatedInventory).toEqual(trough.inventory);
    expect(captive.flags).toContain(GEAR_CONFISCATED_FLAG);
    expect(captive.questItems).not.toContain("cooperation_order");
    expect(captive.confiscatedQuestItems).toEqual(["fortress_map"]);
    const escape = reduce(captive, {
      type: "readingProgress", sceneId: "c2b_escape", blockId: "p:2",
    });
    expect(escape.inventory).toEqual({});
    const recovered = (state: GameState) => reduce(state, {
      type: "readingProgress", sceneId: "c2b_escape", blockId: "p:3",
    });
    const restored = recovered(reload(recovered(escape)));
    expect(restored.inventory).toEqual(trough.inventory);
    expect(restored.confiscatedInventory).toEqual({});
    expect(restored.flags).not.toContain(GEAR_CONFISCATED_FLAG);
    expect(restored.confiscatedQuestItems).toEqual([]);
    expect(restored.questItems).toEqual(["brenor_clasp", "fortress_map"]);
    checkKilns(reload(restored), true);
  });
});
