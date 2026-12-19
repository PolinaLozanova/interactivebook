import { describe, it, expect } from "vitest";
import { SCENE_BY_ID } from "@/content/scenes";
import { buildStream } from "./reading";
import { createInitialState } from "./state";
import { parseSave, serialize } from "./persistence";

function paragraphs(sceneId: string, route: string, rescued: boolean) {
  return buildStream({
    ...createInitialState(), sceneId, visited: [route, sceneId],
    flags: rescued ? ["deren_with"] : [],
  }).flatMap((block) => block.kind === "paragraph" && block.sceneId === sceneId ? [block.text] : []);
}

describe("Deren's promise echoes", () => {
  it.each(["deren_quiet", "deren_loud"])("rewards only the promise route in %s", (sceneId) => {
    const fulfilled = paragraphs(sceneId, "a2_slit", true);
    expect(fulfilled.filter((text) => text.includes("Все пак се върна"))).toHaveLength(1);
    expect(paragraphs(sceneId, "a2_listen", true).join(" ")).not.toContain("Все пак се върна");
    expect(paragraphs(sceneId, "a3", true).join(" ")).not.toContain("Все пак се върна");
  });

  it.each(["land_marten", "bank_after"])("remembers the broken promise only after the death report in %s", (sceneId) => {
    const forgotten = paragraphs(sceneId, "a2_slit", false);
    const report = forgotten.findIndex((text) => text.includes("мъртъв човек с подут глезен"));
    expect(report).toBeGreaterThanOrEqual(0);
    expect(forgotten[report + 1]).toBe("А ти му обеща да се върнеш.");
    expect(paragraphs(sceneId, "a2_slit", true).join(" ")).not.toContain("А ти му обеща да се върнеш.");
    expect(paragraphs(sceneId, "a2_listen", false).join(" ")).not.toContain("А ти му обеща да се върнеш.");
    expect(paragraphs(sceneId, "b1", false).join(" ")).not.toContain("А ти му обеща да се върнеш.");
  });

  it("leaves the previous camp edition's save cursor intact", () => {
    const state = createInitialState();
    const cursor = { sceneId: "prologue", blockId: "p:12", word: 3 };
    const old = { ...serialize(state, { cursor, fontScale: 100 }), contentVersion: "2026-12-19-deren-camp" };
    expect(parseSave(JSON.stringify(old))?.presentation.cursor).toEqual(cursor);
    expect(SCENE_BY_ID.deren_quiet?.choices?.length).toBe(2);
  });
});
