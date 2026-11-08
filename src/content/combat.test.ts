import { describe, expect, it } from "vitest";
import { dieLine, roundLines, roundSummary } from "./combat";
import type { A1aRoundLog } from "@/engine/types";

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
  });

  it("writes the die calculation in Bulgarian", () => {
    expect(dieLine(5, 6, 11)).toBe("Зар 5 + боен опит 6 = 11");
  });
});
