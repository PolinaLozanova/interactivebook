import { describe, expect, it } from "vitest";
import {
  combatTitle,
  dieLine,
  encounterMarkerLabel,
  rollBadges,
  roundLines,
  roundSummary,
} from "./combat";
import type { A1aEncounter, A1aRoundLog } from "@/engine/types";

const base: A1aRoundLog = {
  round: 1,
  targetId: "g1",
  participants: [
    { id: "kalian", die: 4, skill: 6, total: 10 },
    { id: "g1", die: 6, skill: 4, total: 10 },
  ],
  hits: [],
  kalianHp: { before: 24, after: 24 },
  guardHp: {
    g1: { before: 8, after: 8 },
    g2: { before: 8, after: 8 },
  },
};

describe("combat summary", () => {
  it("names a tie instead of a generic miss", () => {
    expect(roundSummary(base)).toBe(
      "Равенство (10 : 10) — няма удар между Калиан и Първи пазач.",
    );
  });

  it("lists a second guard's hit separately", () => {
    expect(
      roundLines({
        ...base,
        participants: [
          { id: "kalian", die: 5, skill: 6, total: 11 },
          { id: "g1", die: 2, skill: 4, total: 6 },
          { id: "g2", die: 4, skill: 4, total: 8 },
        ],
        hits: [
          { from: "kalian", to: "g1", amount: 4 },
          { from: "g2", to: "kalian", amount: 3 },
        ],
      }),
    ).toEqual(["Калиан нанася 4 щети.", "Втори пазач нанася 3 щети."]);
    expect(
      roundLines({
        ...base,
        participants: [
          { id: "kalian", die: 1, skill: 6, total: 7 },
          { id: "g1", die: 6, skill: 4, total: 10 },
          { id: "g2", die: 6, skill: 4, total: 10 },
        ],
        hits: [
          { from: "g1", to: "kalian", amount: 3 },
          { from: "g2", to: "kalian", amount: 3 },
        ],
        kalianHp: { before: 20, after: 14 },
      }),
    ).toEqual([
      "Първи пазач нанася 3 щети.",
      "Втори пазач нанася 3 щети.",
    ]);
  });

  it("writes the die calculation in Bulgarian", () => {
    expect(dieLine(5, 6, 11)).toBe("Зар 5 + боен опит 6 = 11");
  });

  it("derives roll badges from hits and ties", () => {
    expect(rollBadges(base, "kalian")).toEqual([
      { kind: "tie", label: "= равенство" },
    ]);
    expect(rollBadges(base, "g1")).toEqual([
      { kind: "tie", label: "= равенство" },
    ]);

    const clash: A1aRoundLog = {
      ...base,
      participants: [
        { id: "kalian", die: 5, skill: 6, total: 11 },
        { id: "g1", die: 2, skill: 4, total: 6 },
        { id: "g2", die: 4, skill: 4, total: 8 },
      ],
      hits: [
        { from: "kalian", to: "g1", amount: 4 },
        { from: "g2", to: "kalian", amount: 3 },
      ],
    };
    expect(rollBadges(clash, "kalian")).toEqual([
      { kind: "dealt", label: "✓ 4 щети" },
      { kind: "taken", label: "× 3 щети" },
    ]);
    expect(rollBadges(clash, "g1")).toEqual([
      { kind: "taken", label: "× 4 щети" },
    ]);
    expect(rollBadges(clash, "g2")).toEqual([
      { kind: "dealt", label: "✓ 3 щети" },
    ]);
  });
});

const markerEncounter = {
  id: "a1a",
  branch: "ditch",
  derenStatus: "original",
  derenTreated: false,
  clothAid: false,
  careOffered: [],
  careUsed: [],
  combatStarted: true,
  round: 2,
  phase: "victory",
  selectedTarget: null,
  lastResolvedRound: 2,
  lastRound: null,
  rounds: [],
  aftermathRevealed: true,
  guards: {
    g1: { hp: 0, active: false, held: false, trapped: false, joinsAtRound: null },
    g2: { hp: 0, active: false, held: true, trapped: false, joinsAtRound: null },
  },
} satisfies A1aEncounter;

describe("encounter marker copy", () => {
  it("names the hut or cellar fight with the saved outcome", () => {
    expect(combatTitle(markerEncounter)).toBe("Бой край хижата");
    expect(encounterMarkerLabel(markerEncounter)).toBe("Бой край хижата · Победа");
    expect(
      encounterMarkerLabel({
        ...markerEncounter,
        id: "a1b",
        branch: "trap",
      }),
    ).toBe("Бой в избата · Победа");
    expect(
      encounterMarkerLabel({
        ...markerEncounter,
        id: "a1c",
        branch: "rasp",
      }),
    ).toBe("Бой в избата · Победа");
    expect(
      encounterMarkerLabel({ ...markerEncounter, phase: "defeat" }),
    ).toBe("Бой край хижата · Поражение");
    expect(
      combatTitle({
        ...markerEncounter,
        id: "b3a",
        combatStarted: false,
        derenRoll: undefined,
      }),
    ).toBe("След пратеника");
    expect(
      combatTitle({
        ...markerEncounter,
        id: "b3a",
        combatStarted: true,
      }),
    ).toBe("Бой на пътя");
    expect(
      combatTitle({
        ...markerEncounter,
        id: "b3b",
        combatStarted: false,
        derenRoll: undefined,
      }),
    ).toBe("Нареждането от Орвен");
    expect(
      combatTitle({
        ...markerEncounter,
        id: "b3b",
        combatStarted: true,
      }),
    ).toBe("Нареждането от Орвен");
  });
});
