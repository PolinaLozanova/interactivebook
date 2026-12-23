import { describe, expect, it } from "vitest";
import type { Page } from "@/engine/paginate";
import { ALLOWLIST, checkLayout, textLines, type LayoutCheckInput } from "./rules";

function paragraph(
  sceneId: string,
  index: number,
  text: string,
  role?: "lead" | "prompt",
): Page["blocks"][number] {
  return {
    id: `${sceneId}:p:${index}`,
    kind: "paragraph",
    sceneId,
    index,
    text,
    dropCap: false,
    decisionRole: role,
    wordOffset: 0,
  };
}

function check(partial: Partial<LayoutCheckInput> & Pick<LayoutCheckInput, "pages">): ReturnType<typeof checkLayout> {
  return checkLayout({
    section: "prologue",
    width: 1280,
    scale: 100,
    picked: false,
    sources: [],
    cursors: [],
    heights: {},
    lineHeight: 45,
    allowlist: [],
    ...partial,
  });
}

describe("layout rules", () => {
  it("counts a wrapped paragraph as two lines", () => {
    expect(textLines(45, 45)).toBe(1);
    expect(textLines(90, 45)).toBe(2);
    expect(textLines(135, 45)).toBe(3);
  });

  it("fails a short page that nothing excuses", () => {
    const pages: Page[] = [
      {
        role: "text",
        fill: 0.4,
        breakReason: "filled",
        blocks: [paragraph("prologue", 0, "едно две три")],
      },
      {
        role: "text",
        fill: 1,
        breakReason: "filled",
        blocks: [paragraph("prologue", 1, "четири пет шест")],
      },
    ];
    const rules = check({
      pages,
      sources: [
        { sceneId: "prologue", index: 0, text: "едно две три" },
        { sceneId: "prologue", index: 1, text: "четири пет шест" },
      ],
      cursors: [
        { sceneId: "prologue", blockId: "p:0" },
        { sceneId: "prologue", blockId: "p:1" },
      ],
      heights: { "0:0": 90, "1:0": 90 },
    }).map((item) => item.rule);
    expect(rules).toContain("short-page");
  });

  it("allows a short equipment gate", () => {
    const pages: Page[] = [
      {
        role: "text",
        fill: 0.2,
        breakReason: "section end",
        blocks: [
          {
            id: "a_equipment:equipment",
            kind: "equipment",
            sceneId: "a_equipment",
            gate: true,
          },
        ],
      },
      {
        role: "text",
        fill: 1,
        breakReason: "filled",
        blocks: [paragraph("a_arrival", 0, "едно две три")],
      },
    ];
    const rules = check({
      section: "a_briefing",
      pages,
      allowlist: ALLOWLIST,
      sources: [{ sceneId: "a_arrival", index: 0, text: "едно две три" }],
      cursors: [
        { sceneId: "a_equipment", blockId: "equipment" },
        { sceneId: "a_arrival", blockId: "p:0" },
      ],
      heights: { "1:0": 90 },
    }).map((item) => item.rule);
    expect(rules).not.toContain("short-page");
  });

  it("allows a lead on the left page and the prompt with the boxes on the right", () => {
    const lead = paragraph("prologue", 0, "попитай сега", "lead");
    const prompt = paragraph("prologue", 1, "Какво ще попиташ?", "prompt");
    const choices = {
      id: "prologue:choices",
      kind: "choices" as const,
      sceneId: "prologue",
      weight: "fork" as const,
    };
    const facing = check({
      pages: [
        { role: "text", fill: 1, breakReason: "decision group moved", blocks: [lead] },
        { role: "text", fill: 1, breakReason: "section end", blocks: [prompt, choices] },
      ],
      sources: [
        { sceneId: "prologue", index: 0, text: "попитай сега" },
        { sceneId: "prologue", index: 1, text: "Какво ще попиташ?" },
      ],
      cursors: [
        { sceneId: "prologue", blockId: "p:0" },
        { sceneId: "prologue", blockId: "p:1" },
        { sceneId: "prologue", blockId: "choices" },
      ],
      heights: { "0:0": 90, "1:0": 90 },
    }).map((item) => item.rule);
    expect(facing).not.toContain("decision-split");
    expect(facing).not.toContain("prompt-without-lead");
    expect(facing).not.toContain("fork-plate");

    const broken = check({
      pages: [
        { role: "text", fill: 1, breakReason: "filled", blocks: [lead] },
        {
          role: "plate",
          fill: 0,
          breakReason: "decision group moved",
          blocks: [{ id: "prologue:ornament", kind: "ornament", sceneId: "prologue" }],
        },
        { role: "text", fill: 0.4, breakReason: "section end", blocks: [prompt, choices] },
      ],
      pageHeight: 400,
      heights: { "2:0": 40, "2:1": 80 },
      sources: [
        { sceneId: "prologue", index: 0, text: "попитай сега" },
        { sceneId: "prologue", index: 1, text: "Какво ще попиташ?" },
      ],
      cursors: [
        { sceneId: "prologue", blockId: "p:0" },
        { sceneId: "prologue", blockId: "p:1" },
        { sceneId: "prologue", blockId: "choices" },
      ],
    }).map((item) => item.rule);
    expect(broken).toContain("decision-split");
    expect(broken).toContain("prompt-without-lead");

    const skipped = check({
      pages: [
        { role: "text", fill: 0.9, breakReason: "decision group moved", blocks: [paragraph("prologue", 3, "преди")] },
        {
          role: "plate",
          fill: 0,
          breakReason: "decision group moved",
          blocks: [{ id: "prologue:ornament", kind: "ornament", sceneId: "prologue" }],
        },
        { role: "text", fill: 0.4, breakReason: "section end", blocks: [lead, prompt, choices] },
      ],
      pageHeight: 400,
      heights: { "2:0": 80, "2:1": 40, "2:2": 80 },
      sources: [
        { sceneId: "prologue", index: 0, text: "попитай сега" },
        { sceneId: "prologue", index: 1, text: "Какво ще попиташ?" },
        { sceneId: "prologue", index: 3, text: "преди" },
      ],
      cursors: [
        { sceneId: "prologue", blockId: "p:0" },
        { sceneId: "prologue", blockId: "p:1" },
        { sceneId: "prologue", blockId: "p:3" },
        { sceneId: "prologue", blockId: "choices" },
      ],
    }).map((item) => item.rule);
    expect(skipped).toContain("group-spread");
    expect(skipped).not.toContain("decision-split");

    const together = check({
      pages: [
        { role: "text", fill: 1, breakReason: "section end", blocks: [lead, prompt, choices] },
        {
          role: "plate",
          fill: 0,
          breakReason: "section end",
          blocks: [{ id: "prologue:ornament", kind: "ornament", sceneId: "prologue" }],
        },
      ],
      sources: [
        { sceneId: "prologue", index: 0, text: "попитай сега" },
        { sceneId: "prologue", index: 1, text: "Какво ще попиташ?" },
      ],
      cursors: [
        { sceneId: "prologue", blockId: "p:0" },
        { sceneId: "prologue", blockId: "p:1" },
        { sceneId: "prologue", blockId: "choices" },
      ],
      heights: { "0:0": 90, "0:1": 90 },
    }).map((item) => item.rule);
    expect(together).not.toContain("decision-split");
    expect(together).not.toContain("fork-plate");
    expect(together).not.toContain("fork-left");
  });

  it("allows continuation on the right only beside the previous decision's actual left illustration", () => {
    const choices = { id: "b_arrival:choices", kind: "choices" as const, sceneId: "b_arrival", weight: "fork" as const };
    const pages: Page[] = [
      { role: "text", fill: 1, blocks: [paragraph("b_arrival", 0, "Arrival")] },
      { role: "text", fill: 1, blocks: [choices], breakReason: "section end" },
      { role: "plate", fill: 0, continuesOnFacingPage: true, blocks: [{ id: "b_arrival:mill-plate", kind: "ornament", sceneId: "b_arrival" }] },
      { role: "text", fill: 1, blocks: [paragraph("b1_ilina", 0, "Continuation")] },
    ];
    expect(check({ pages }).map((item) => item.rule)).not.toContain("fork-left");
    pages[2]!.blocks[0] = { id: "b_arrival:ornament", kind: "ornament", sceneId: "b_arrival" };
    expect(check({ pages }).map((item) => item.rule)).toContain("fork-left");
  });

  it("flags a one-line fragment of a split paragraph", () => {
    const rules = check({
      pages: [
        {
          role: "text",
          fill: 1,
          breakReason: "widow rule",
          blocks: [{ ...paragraph("prologue", 0, "едно две"), wordOffset: 0 }],
        },
        {
          role: "text",
          fill: 1,
          breakReason: "filled",
          blocks: [{ ...paragraph("prologue", 0, "три"), wordOffset: 2 }],
        },
      ],
      sources: [{ sceneId: "prologue", index: 0, text: "едно две три" }],
      cursors: [{ sceneId: "prologue", blockId: "p:0" }],
      heights: { "0:0": 40, "1:0": 40 },
      lineHeight: 45,
    }).map((item) => item.rule);
    expect(rules).toContain("widow");
    expect(rules).not.toContain("round-trip");
  });

  it("rejects a manuscript paragraph that was not rebuilt", () => {
    const rules = check({
      pages: [
        {
          role: "text",
          fill: 1,
          breakReason: "filled",
          blocks: [paragraph("prologue", 0, "едно")],
        },
      ],
      sources: [{ sceneId: "prologue", index: 0, text: "едно две" }],
      cursors: [{ sceneId: "prologue", blockId: "p:0" }],
      heights: { "0:0": 90 },
    }).map((item) => item.rule);
    expect(rules).toContain("round-trip");
  });

  it("rejects a block id that the page does not contain", () => {
    const rules = check({
      pages: [
        {
          role: "text",
          fill: 1,
          breakReason: "filled",
          blocks: [paragraph("prologue", 0, "едно две")],
        },
      ],
      sources: [{ sceneId: "prologue", index: 0, text: "едно две" }],
      cursors: [{ sceneId: "prologue", blockId: "p:4" }],
      heights: { "0:0": 90 },
    }).map((item) => item.rule);
    expect(rules).toContain("position");
  });

  it("rejects a plate after a small choice", () => {
    const rules = check({
      pages: [
        {
          role: "text",
          fill: 1,
          breakReason: "section end",
          blocks: [
            {
              id: "c1b:choices",
              kind: "choices",
              sceneId: "c1b",
              weight: "micro",
            },
          ],
        },
        {
          role: "plate",
          fill: 0,
          breakReason: "section end",
          blocks: [{ id: "c1b:ornament", kind: "ornament", sceneId: "c1b" }],
        },
      ],
      cursors: [{ sceneId: "c1b", blockId: "choices" }],
    }).map((item) => item.rule);
    expect(rules).toContain("micro-spread");
  });

  it("lets a widow page sit between 65% and 80%", () => {
    const page = (fill: number, reason: Page["breakReason"]): Page => ({
      role: "text",
      fill,
      breakReason: reason,
      blocks: [paragraph("prologue", 0, "едно две три")],
    });
    const rulesFor = (pages: Page[]) =>
      check({
        pages,
        sources: [{ sceneId: "prologue", index: 0, text: "едно две три" }],
        cursors: [{ sceneId: "prologue", blockId: "p:0" }],
        heights: { "0:0": 90 },
      }).map((item) => item.rule);
    expect(rulesFor([page(0.7, "widow rule"), page(1, "filled")])).not.toContain("short-page");
    expect(rulesFor([page(0.6, "widow rule"), page(1, "filled")])).toContain("short-page");
    expect(rulesFor([page(0.7, "filled"), page(1, "filled")])).toContain("short-page");
  });

  it("fails two adjacent pages under 35% and allows a plate", () => {
    const text = (fill: number): Page => ({
      role: "text",
      fill,
      breakReason: "filled",
      blocks: [paragraph("prologue", 0, "едно две")],
    });
    const bare = check({
      pages: [text(0.2), text(0.3)],
      sources: [{ sceneId: "prologue", index: 0, text: "едно две" }],
      cursors: [{ sceneId: "prologue", blockId: "p:0" }],
      heights: { "0:0": 90, "1:0": 90 },
    }).map((item) => item.rule);
    expect(bare).toContain("thin-pair");

    const plated = check({
      pages: [
        text(0.2),
        {
          role: "plate",
          fill: 0,
          breakReason: "section end",
          blocks: [{ id: "prologue:ornament", kind: "ornament", sceneId: "prologue" }],
        },
      ],
      allowlist: ALLOWLIST,
      sources: [{ sceneId: "prologue", index: 0, text: "едно две" }],
      cursors: [{ sceneId: "prologue", blockId: "p:0" }],
      heights: { "0:0": 90 },
    }).map((item) => item.rule);
    expect(plated).not.toContain("thin-pair");
  });

  it("excuses only the two known thin pairs", () => {
    const full = (): Page => ({
      role: "text",
      fill: 1,
      breakReason: "filled",
      blocks: [paragraph("b3", 0, "едно две")],
    });
    const short = (): Page => ({
      role: "text",
      fill: 0.2,
      breakReason: "decision group moved",
      blocks: [paragraph("b3", 1, "три четири")],
    });
    const rulesFor = (section: string, scale: number, width: number, lead: number) =>
      check({
        section,
        scale,
        width,
        pages: [...Array.from({ length: lead - 1 }, full), short(), short()],
        allowlist: ALLOWLIST,
        sources: [
          { sceneId: "b3", index: 0, text: "едно две" },
          { sceneId: "b3", index: 1, text: "три четири" },
        ],
        cursors: [
          { sceneId: "b3", blockId: "p:0" },
          { sceneId: "b3", blockId: "p:1" },
        ],
        heights: {},
      }).map((item) => item.rule);
    expect(rulesFor("b3", 100, 1024, 8)).not.toContain("thin-pair");
    expect(rulesFor("c1", 118, 1280, 10)).not.toContain("thin-pair");
    expect(rulesFor("b3", 100, 1024, 4)).toContain("thin-pair");
    expect(rulesFor("b3", 118, 1024, 8)).toContain("thin-pair");
    expect(rulesFor("c1", 100, 1280, 10)).toContain("thin-pair");
    expect(rulesFor("b2", 100, 1024, 8)).toContain("thin-pair");
  });

  it("keeps a reason on every allowlist entry", () => {
    expect(ALLOWLIST.length).toBeGreaterThan(0);
    for (const entry of ALLOWLIST) {
      expect(entry.reason.trim().length).toBeGreaterThan(0);
      expect(entry.rule).toBeTruthy();
    }
  });
});
