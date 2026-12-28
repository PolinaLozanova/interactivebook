import { describe, expect, it } from "vitest";
import { afterDrag, dragOffset, tapSide } from "./gesture";

describe("phone page gestures", () => {
  it("goes back from the left edge and on from the rest", () => {
    expect(tapSide(20, 400)).toBe(-1);
    expect(tapSide(200, 400)).toBe(1);
    expect(tapSide(390, 400)).toBe(1);
  });

  it("turns on a long pull or a flick and falls back otherwise", () => {
    expect(afterDrag(-120, 900, 400)).toBe(1);
    expect(afterDrag(120, 900, 400)).toBe(-1);
    expect(afterDrag(-40, 60, 400)).toBe(1);
    expect(afterDrag(-40, 600, 400)).toBe(0);
    expect(afterDrag(-12, 10, 400)).toBe(0);
  });

  it("only gives a little where there is no page", () => {
    expect(dragOffset(-200, 400, true)).toBe(-200);
    expect(Math.abs(dragOffset(-200, 400, false))).toBeLessThanOrEqual(28);
  });
});
