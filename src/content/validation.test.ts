import { describe, expect, it } from "vitest";
import { validateContent } from "@/engine/validation";

describe("content validation", () => {
  it("treats unwritten choices as marked, not broken", () => {
    const issues = validateContent();
    expect(issues.filter((issue) => issue.level === "error")).toEqual([]);
  });
});
