import { legacyRouteFixture } from "./legacy_route_fixture";
import { describe, expect, it } from "vitest";
import { C1A_TEXT } from "@/content/c1a";
import { KILNS_SCENE_ID, KILNS_TEXT } from "@/content/kilns";
import { CATALOG } from "@/content/items";
import { SCENE_BY_ID } from "@/content/scenes";
import { choicesForScene } from "./c1a_choices";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import { encounterAftermathCursor } from "./encounter";
import { buildStream, revealLinearContinuations } from "./reading";
import { createInitialState } from "./state";

function faces(...dice: number[]) {
  let i = 0;
  return () => {
    const face = dice[i] ?? 6;
    i += 1;
    return (face - 1) / 6;
  };
}

function packItems(
  state: ReturnType<typeof createInitialState>,
  ids: string[],
) {
  let next = state;
  for (const id of ids) {
    next = reduce(next, { type: "draft", itemId: id, delta: 1 });
  }
  return reduce(next, { type: "confirmLoadout" });
}

function paragraphsOf(
  state: ReturnType<typeof createInitialState>,
  sceneId: string,
) {
  return buildStream(state)
    .filter(
      (block) =>
        block.kind === "paragraph" &&
        block.sceneId === sceneId &&
        "text" in block,
    )
    .map((block) => ("text" in block ? block.text : ""));
}

function playToC1(withTrap: boolean) {
  let state = legacyRouteFixture("choose_c");
  const ids = CATALOG.slice(0, withTrap ? 5 : 6).map((item) => item.id);
  if (withTrap) ids.push("leg_trap");
  state = packItems(state, ids.slice(0, 6));
  state = reduce(state, { type: "choose", choiceId: "c1" });
  return reduce(state, { type: "choose", choiceId: "c1a" });
}

function killGuard(
  state: ReturnType<typeof createInitialState>,
  guardId: "g1" | "g2",
) {
  let next = state;
  if (
    next.encounter &&
    next.encounter.phase === "combat" &&
    next.encounter.lastResolvedRound === next.encounter.round
  ) {
    next = reduce(next, { type: "encounterAdvance" });
  }
  next = reduce(next, { type: "encounterSelect", guardId });
  next = reduce(next, {
    type: "encounterResolve",
    random: faces(6, 1),
  });
  return next;
}

describe("C1a escape", () => {
  it("publishes all three C1 choices", () => {
    const choices = SCENE_BY_ID.c1?.choices ?? [];
    expect(choices.find((choice) => choice.id === "c1a")?.unwritten).toBe(false);
    expect(choices.find((choice) => choice.id === "c1b")?.unwritten).toBe(false);
    expect(choices.find((choice) => choice.id === "c1c")?.unwritten).toBe(false);
  });

  it.each([
    ["c1a_trap", true, "Другият се задържа на вратата"],
    ["c1a_sword", false, "На прага на избата се показва втори пазач."],
  ] as const)("calls the second guard from the courtyard in %s", (choiceId, withTrap, entrance) => {
    const state = reduce(playToC1(withTrap), { type: "choose", choiceId });
    const paragraphs = paragraphsOf(state, "c1a");
    const shout = paragraphs.findIndex((text) => text.startsWith("— При водата!"));
    expect(shout).toBeGreaterThan(0);
    expect(paragraphs[shout + 1]).toBe("Откъм двора му отговаря друг глас.");
    expect(paragraphs.findIndex((text) => text.startsWith(entrance))).toBeGreaterThan(shout + 1);
  });

  it("keeps the trap choice visible but unmet when none is packed", () => {
    const state = playToC1(false);
    const listed = choicesForScene(state, "c1a");
    expect(listed.map((choice) => choice.id)).toEqual(["c1a_trap", "c1a_sword"]);
    expect(listed[0]?.label).toBe("Ще поставиш капана пред вратата.");
    expect(listed[0]?.requires?.itemId).toBe("leg_trap");
    expect(listed[1]?.label).toBe("Ще задържиш преследвачите с меча.");
    const blocked = reduce(state, { type: "choose", choiceId: "c1a_trap" });
    expect(blocked.encounter).toBeNull();
    expect(blocked.inventory.leg_trap ?? 0).toBe(0);
  });

  it("offers trap or keep when a trap is packed and spends it once", () => {
    const before = playToC1(true);
    expect(before.inventory.leg_trap).toBe(1);
    const listed = choicesForScene(before, "c1a");
    expect(listed.map((choice) => choice.id)).toEqual(["c1a_trap", "c1a_sword"]);
    expect(listed[0]?.label).toBe("Ще поставиш капана пред вратата.");
    expect(listed[1]?.label).toBe(
      "Ще запазиш капана и ще задържиш преследвачите с меча.",
    );
    const trapped = reduce(before, { type: "choose", choiceId: "c1a_trap" });
    expect(trapped.inventory.leg_trap ?? 0).toBe(0);
    expect(trapped.encounter?.branch).toBe("trap");
    expect(trapped.encounter?.guards.g1.trapped).toBe(true);
    expect(trapped.encounter?.guards.g2.active).toBe(true);
    const again = reduce(trapped, { type: "choose", choiceId: "c1a_trap" });
    expect(again.inventory.leg_trap ?? 0).toBe(0);
  });

  it("keeps the trap when choosing the sword path", () => {
    const before = playToC1(true);
    const sword = reduce(before, { type: "choose", choiceId: "c1a_sword" });
    expect(sword.inventory.leg_trap).toBe(1);
    expect(sword.encounter?.branch).toBe("sword");
    expect(sword.encounter?.guards.g1.active).toBe(true);
    expect(sword.encounter?.guards.g2.active).toBe(false);
  });

  it("fights two drain guards sequentially then one in the forest", () => {
    let state = playToC1(false);
    state = reduce(state, { type: "choose", choiceId: "c1a_sword" });
    state = { ...state, health: 24 };
    state = killGuard(state, "g1");
    state = killGuard(state, "g1");
    expect(state.encounter?.branch).toBe("sword");
    expect(paragraphsOf(state, "c1a").join(" ")).toContain(C1A_TEXT.secondGuard);
    state = reduce(state, { type: "encounterAdvance" });
    expect(state.encounter?.guards.g2.active).toBe(true);
    state = killGuard(state, "g2");
    state = killGuard(state, "g2");
    expect(state.encounter?.branch).toBe("sword");
    expect(state.encounter?.phase).toBe("victory");
    expect(paragraphsOf(state, "c1a").join(" ")).not.toContain(
      C1A_TEXT.afterDrain[0],
    );
    state = reduce(state, { type: "encounterReveal" });
    expect(state.flags).toContain("c1a_drain_won");
    expect(state.encounter?.branch).toBe("forest");
    expect(state.encounter?.phase).toBe("combat");
    const kinds = buildStream(state).map((block) =>
      block.kind === "encounter" ? `${block.kind}:${block.stage ?? ""}` : block.kind,
    );
    expect(kinds).toContain("encounter:drain");
    expect(kinds).toContain("encounter:forest");
    expect(kinds.indexOf("encounter:drain")).toBeLessThan(
      kinds.indexOf("encounter:forest"),
    );
    expect(paragraphsOf(state, "c1a").join(" ")).toContain(
      C1A_TEXT.afterDrain[0],
    );
    expect(paragraphsOf(state, "c1a").join(" ")).toContain(
      C1A_TEXT.forestScene[0],
    );
    expect(encounterAftermathCursor(state)?.blockId).toBe("encounter");
    state = killGuard(state, "g1");
    state = killGuard(state, "g1");
    expect(state.encounter?.phase).toBe("victory");
    state = reduce(state, { type: "encounterReveal" });
    expect(encounterAftermathCursor(state)?.blockId).toBe("encounter:forest");
    expect(paragraphsOf(state, "c1a").join(" ")).toContain(
      "Капитан Орвен!",
    );
    expect(paragraphsOf(state, "c1a").join(" ")).toContain(
      "купчина дърва в края на двора",
    );
    const atKilns = revealLinearContinuations(state);
    expect(atKilns.sceneId).toBe(KILNS_SCENE_ID);
    const joined = paragraphsOf(atKilns, KILNS_SCENE_ID).join(" ");
    expect(joined).toContain(KILNS_TEXT.appearFirst);
    expect(joined).not.toContain("От навеса излиза мъж с бели ръкавици. Спомняш си бележката, която намери у пратеника. Мъжът се обръща към Орвен.");
    expect(joined).not.toContain(KILNS_TEXT.appearDeren);
    expect(joined).toContain(KILNS_TEXT.opening);
  });

  it("ends on drain defeat without reaching the kilns", () => {
    let state = playToC1(false);
    state = reduce(state, { type: "choose", choiceId: "c1a_sword" });
    state = { ...state, health: 3 };
    state = reduce(state, { type: "encounterSelect", guardId: "g1" });
    state = reduce(state, {
      type: "encounterResolve",
      random: faces(1, 6),
    });
    expect(state.encounter?.phase).toBe("defeat");
    state = reduce(state, { type: "encounterReveal" });
    expect(paragraphsOf(state, "c1a").join(" ")).toContain(C1A_TEXT.drainDefeat);
    expect(revealLinearContinuations(state).sceneId).toBe("c1a");
    expect(revealLinearContinuations(state).visited).not.toContain(KILNS_SCENE_ID);
  });

  it("ends on forest defeat without reaching the kilns", () => {
    let state = playToC1(true);
    state = reduce(state, { type: "choose", choiceId: "c1a_trap" });
    state = { ...state, health: 24 };
    state = killGuard(state, "g2");
    state = killGuard(state, "g2");
    expect(state.encounter?.phase).toBe("victory");
    state = reduce(state, { type: "encounterReveal" });
    expect(state.encounter?.branch).toBe("forest");
    state = { ...state, health: 3 };
    state = reduce(state, { type: "encounterSelect", guardId: "g1" });
    state = reduce(state, {
      type: "encounterResolve",
      random: faces(1, 6),
    });
    expect(state.encounter?.phase).toBe("defeat");
    state = reduce(state, { type: "encounterReveal" });
    expect(paragraphsOf(state, "c1a").join(" ")).toContain(C1A_TEXT.forestDefeat);
    expect(revealLinearContinuations(state).visited).not.toContain(KILNS_SCENE_ID);
  });

  it("keeps trap spend across save and reload", () => {
    let state = playToC1(true);
    state = reduce(state, { type: "choose", choiceId: "c1a_trap" });
    expect(state.inventory.leg_trap ?? 0).toBe(0);
    const loaded = parseSave(JSON.stringify(serialize(state)));
    expect(loaded?.state.inventory.leg_trap ?? 0).toBe(0);
    expect(loaded?.state.encounter?.branch).toBe("trap");
    expect(loaded?.state.encounter?.guards.g1.trapped).toBe(true);
  });
});
