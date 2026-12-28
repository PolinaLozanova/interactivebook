import { describe, expect, it } from "vitest";
import { FIT_MIN, largestFit } from "./useFit";

describe("dialog fit", () => {
  it("keeps full size when it fits, shrinks only as needed and never below the readable minimum", () => {
    expect(largestFit(() => true)).toBe(1);
    const share = largestFit((next) => next <= 0.86);
    expect(share).toBeLessThanOrEqual(0.86);
    expect(share).toBeGreaterThan(0.85);
    expect(largestFit(() => false)).toBe(FIT_MIN);
    expect(largestFit((next) => next <= 0.9, 0.8)).toBe(0.8);
    expect(largestFit(() => false, 1, FIT_MIN, 1)).toBe(1);
  });
});
