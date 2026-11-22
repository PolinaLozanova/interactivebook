import { describe, expect, it } from "vitest";
import { SCENES } from "@/content/scenes";
import { manuscriptSections, sectionVariants } from "./sections";

describe("manuscript sections", () => {
  const sections = manuscriptSections();

  it("keeps the prologue and common preparation as one section", () => {
    expect(sections.find((section) => section.id === "prologue")?.sceneIds).toEqual([
      "prologue",
      "prologue_equipment",
    ]);
  });

  it("opens the playable arrival as its own section after the shared route choice", () => {
    const briefing = sections.find((section) => section.id === "a_briefing");
    expect(briefing?.sceneIds).toEqual([
      "a_briefing",
      "a_equipment",
    ]);
    expect(sections.find((section) => section.id === "a_arrival")?.sceneIds[0]).toBe("a_arrival");
    expect(briefing?.sceneIds).not.toContain("a1");
  });

  it("starts the cellar on its own and keeps the road with the smoke choice", () => {
    expect(sections.find((section) => section.id === "a1")?.sceneIds).toEqual(["a1"]);
    const smoke = sections.find((section) => section.id === "a1a");
    expect(smoke?.sceneIds[0]).toBe("a1a");
    expect(smoke?.sceneIds).toContain("upper_road");
    expect(sections.some((section) => section.id === "upper_road")).toBe(false);
  });

  it("covers every approved scene", () => {
    const covered = new Set(sections.flatMap((section) => section.sceneIds));
    for (const scene of SCENES) {
      expect(covered.has(scene.id)).toBe(true);
    }
  });

  it("measures the equipment gate and the packed departure separately", () => {
    const briefing = sections.find((section) => section.id === "a_briefing");
    expect(briefing).toBeTruthy();
    expect(sectionVariants(briefing!).map((variant) => variant.id)).toEqual([
      "a_briefing",
      "a_briefing#ready",
    ]);
    expect(sectionVariants(sections.find((section) => section.id === "prologue")!).map(
      (variant) => variant.equipmentConfirmed,
    )).toEqual([false, true]);
  });
});
