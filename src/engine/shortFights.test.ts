import { describe, expect, it } from "vitest";
import { isBookEnding } from "./reading";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import { fightShort, readPrologue, readToTheGate, throws } from "./prologue_fixture";
import { createInitialState } from "./state";

const spar = () => reduce(createInitialState(), { type: "choose", choiceId: "spar_show" });

describe("the fights of the first part", () => {
  it("ends the lesson on the second hit, takes no life and comes to the rider either way", () => {
    for (const win of [true, false]) {
      const after = fightShort(spar(), win);
      expect(after.visited).toContain(win ? "prologue_spar_won" : "prologue_spar_lost");
      expect(after.sceneId).toBe("prologue_rider");
      expect(after.health).toBe(24);
      expect(after.encounter).toBeNull();
    }
    expect(readToTheGate().sceneId).toBe("prologue_rider");
  });

  it("goes on after a loss to the man in the apron, and the healer binds the wound", () => {
    for (const apron of ["apron_ask", "apron_sip"]) {
      const lost = readPrologue({ win: false, apron });
      expect(lost.visited).toContain("prologue_apron_lost");
      expect(lost.sceneId).toBe("prologue_equipment");
      expect(lost.flags).toEqual(expect.arrayContaining(["apron_wounded", "recruit_saved_you"]));
      expect(lost.health).toBe(24);
    }
    expect(readPrologue().flags).not.toContain("apron_wounded");
  });

  it("is no end of the book while the lost fight is on the screen, and survives a save", () => {
    let state = spar();
    state = reduce(state, { type: "encounterResolve", random: throws(1, 6) });
    state = reduce(state, { type: "encounterAdvance" });
    state = parseSave(JSON.stringify(serialize(state)))!.state;
    state = reduce(state, { type: "encounterResolve", random: throws(1, 6) });
    expect(state.encounter?.phase).toBe("defeat");
    expect(isBookEnding(state)).toBe(false);
    expect(reduce(state, { type: "encounterReveal" }).sceneId).toBe("prologue_rider");
  });
});
