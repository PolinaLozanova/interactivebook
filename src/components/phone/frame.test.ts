import { describe, expect, it } from "vitest";
import { columnWidth } from "./frame";

describe("the phone page on a tablet", () => {
  it.each([
    [800, 1280, 740],
    [1280, 800, 500],
    [600, 960, 600],
    [960, 600, 375],
    [320, 900, 320],
  ])("on %s by %s is %s wide", (width, height, expected) => {
    expect(columnWidth(width, height)).toBe(expected);
  });
});
