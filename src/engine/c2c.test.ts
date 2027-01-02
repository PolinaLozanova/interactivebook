import { expect, it } from "vitest";
import { applyCast } from "@/content/cast";
import manuscript from "../../docs/scenes/V2c_Kovchegat.md?raw";
import { SCENE_BY_ID } from "@/content/scenes";
import { rollOn } from "./prologue_fixture";
import { reduce } from "./game";
import { parseSave, serialize } from "./persistence";
import { buildStream, canUnlockForward } from "./reading";
import { createInitialState } from "./state";

it("reads the approved coffin route from the storehouse through awakening", () => {
  const sharedCell = SCENE_BY_ID.c2c_cell?.paragraphs;
  expect(sharedCell?.slice(-3).map(applyCast)).toEqual([
    "— В раницата му имаше писмо от началника на Варден.",
    "— Като го докараха, Орвен го позна. Срещал го е във Варден.",
    "Как ще постъпиш?",
  ]);
  const cellReplies = {
    a3b_kilns: "— Като го доведоха, Орвен го позна. Виждал го е във Варден.",
    c2c_cell: applyCast(sharedCell?.at(-2) ?? ""),
  };
  for (const [id, reply] of Object.entries(cellReplies)) {
    const expectedIntro = sharedCell?.slice(0, -2).map((paragraph, index) =>
      id === "a3b_kilns" && index === 0
        ? paragraph.replace("Мечът и раницата ти ги няма.", "Мечът и раницата ти ги няма. По дяволите. И писмото е в раницата.")
        : paragraph,
    );
    expect(SCENE_BY_ID[id]?.paragraphs.slice(0, -2).map(applyCast)).toEqual(
      expectedIntro?.map(applyCast),
    );
    expect(applyCast(SCENE_BY_ID[id]?.paragraphs.at(-2) ?? "")).toBe(reply);
    expect(SCENE_BY_ID[id]?.paragraphs.at(-1)).toBe("Как ще постъпиш?");
    expect(SCENE_BY_ID[id]?.choices?.map((choice) => choice.id)).toEqual([
      "cell_early",
      "cell_wait",
    ]);
    expect(SCENE_BY_ID[id]?.continueTo).toBeUndefined();
  }
  const start = {
    ...createInitialState(),
    sceneId: "c2",
    visited: ["c2"],
    selectedRoute: "c" as const,
    questItems: ["brenor_clasp", "cooperation_order"],
  };
  expect(SCENE_BY_ID.c2?.choices?.map(({ to }) => to)).toEqual(["c2a", "c2b", "c2c"]);
  expect(SCENE_BY_ID.c2?.choices?.find(({ id }) => id === "c2c")?.label)
    .toBe("Ще останеш в укритие и ще наблюдаваш какво става в двора.");
  const end = rollOn(reduce(start, { type: "choose", choiceId: "c2c" }));
  expect(end.visited).toEqual(["c2", "c2c", "c2c_stuck", "c2c_found", "c2c_cell"]);
  expect(end.questItems).toEqual(["brenor_clasp"]);
  expect(end.confiscatedQuestItems).toEqual(["cooperation_order"]);
  expect(end.encounter).toBeNull();
  expect(canUnlockForward(end)).toBe(false);
  const restored = parseSave(JSON.stringify(serialize(end)))!.state;
  const [journey, awakening] = manuscript.split("## Текст")[1]!
    .split("## Граница на сцената")[0]!.split("## Събуждане");
  const approved = [journey!, awakening!].flatMap((part) => part.trim().split(/\r?\n\s*\r?\n/));
  // 1 January: those beside the coffin cough as one.
  const blocks = buildStream(restored).filter((block) =>
    !(block.kind === "paragraph" && block.text.startsWith("Един от мъжете до каруцата се закашля.")) && (block.sceneId === "c2c" || block.sceneId === "c2c_cell"));
  expect(blocks.map((block) => block.kind === "paragraph" ? block.text : block.kind)).toEqual([
    // 2 January: the blow comes after the cart has stuck below him.
    ...approved.slice(0, -(sharedCell!.length)),
    "sceneDivider",
    ...approved.slice(-(sharedCell!.length - 1)).map((text) => text.replace("Орвен го позна още на поста.", "Като го докараха, Орвен го позна.")),
    "Как ще постъпиш?",
    "choices",
  ]);
});
