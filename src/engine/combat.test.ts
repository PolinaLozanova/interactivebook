import { describe, expect, it } from "vitest";
import { chooseCombatTarget, damageTaken, resolveEncounterRound } from "./combat";

function faces(...dice: number[]) {
  let index = 0;
  return () => ((dice[index++] ?? 1) - 0.5) / 6;
}

const attackers = {
  attacker: { id: "kalian", skill: 6, damage: 4 },
  enemies: [
    { id: "g1", skill: 4, damage: 3 },
    { id: "g2", skill: 4, damage: 3 },
  ],
};

describe("combat targeting", () => {
  it("auto-selects a single active enemy and clears when none remain", () => {
    expect(chooseCombatTarget(["g1"], null)).toBe("g1");
    expect(chooseCombatTarget(["g2"], "g1")).toBe("g2");
    expect(chooseCombatTarget([], "g1")).toBeNull();
  });

  it("requires a manual target when two enemies act and clears an auto-pick if one joins", () => {
    expect(chooseCombatTarget(["g1", "g2"], null)).toBeNull();
    expect(chooseCombatTarget(["g1", "g2"], "g1")).toBe("g1");
    expect(chooseCombatTarget(["g1", "g2"], "g1", ["g2"])).toBeNull();
  });
});

describe("shared encounter combat", () => {
  it("lets Kalian roll once and damage only the selected target", () => {
    const round = resolveEncounterRound({
      ...attackers,
      targetId: "g1",
      random: faces(6, 1, 1),
    });
    expect(round.participants.find((entry) => entry.id === "kalian")).toEqual({
      id: "kalian",
      die: 6,
      skill: 6,
      total: 12,
    });
    expect(round.hits).toEqual([{ from: "kalian", to: "g1", amount: 4 }]);
    expect(damageTaken(round.hits, "g2")).toBe(0);
  });

  it("lets every acting enemy roll once and hit independently for 3", () => {
    const round = resolveEncounterRound({
      ...attackers,
      targetId: "g1",
      random: faces(1, 6, 6),
    });
    expect(round.hits).toEqual([
      { from: "g1", to: "kalian", amount: 3 },
      { from: "g2", to: "kalian", amount: 3 },
    ]);
    expect(damageTaken(round.hits, "kalian")).toBe(6);
  });

  it("records a hit on the target and a separate hit from the other enemy", () => {
    const round = resolveEncounterRound({
      ...attackers,
      targetId: "g1",
      random: faces(3, 1, 6),
    });
    expect(round.hits).toEqual([
      { from: "kalian", to: "g1", amount: 4 },
      { from: "g2", to: "kalian", amount: 3 },
    ]);
  });

  it("records no hit on a tied matchup and skips enemies that do not act", () => {
    const tied = resolveEncounterRound({
      attacker: { id: "kalian", skill: 6, damage: 4 },
      targetId: "g1",
      enemies: [{ id: "g1", skill: 4, damage: 3 }],
      random: faces(1, 3),
    });
    expect(tied.hits).toEqual([]);
    const oneFoe = resolveEncounterRound({
      ...attackers,
      targetId: "g2",
      enemies: [{ id: "g2", skill: 4, damage: 3 }],
      random: faces(1, 6, 6),
    });
    expect(oneFoe.participants.map((entry) => entry.id)).toEqual(["kalian", "g2"]);
    expect(oneFoe.hits).toEqual([{ from: "g2", to: "kalian", amount: 3 }]);
    expect(damageTaken(oneFoe.hits, "kalian")).toBe(3);
  });
});
