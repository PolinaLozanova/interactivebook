import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { reduce } from "@/engine/game";
import { pictureCursor, indexForCursor, paginate, nextIndex, prevIndex, type Measurer, type Page } from "@/engine/paginate";
import { buildStream } from "@/engine/reading";
import { createInitialState } from "@/engine/state";
import type { GameState } from "@/engine/types";
import { wordTokens } from "@/engine/words";
import { FolioContent } from "./FolioContent";

const baseSrc = "/images/seat-ritual.webp";
const torchSrc = "/images/seat-fallen-torch.webp";
const fireSrc = "/images/seat-ritual-released-hands.webp";
const plateId = "rite:ritual-plate";
const noop = () => {};

function render(page: Page, state: GameState) {
  return renderToStaticMarkup(<FolioContent page={page} state={state}
    historical={state.sceneId !== "rite"} onChoose={noop}
    onOpenCombat={noop} onOpenEquipment={noop} />);
}

function sizing(scale: number): Measurer {
  const line = 20 * scale;
  return {
    heading: () => 40,
    paragraph: (text) => Math.ceil(wordTokens(text).length / 12) * line,
    fitWords: (text, _drop, maxHeight) => {
      const count = Math.min(wordTokens(text).length, Math.floor(maxHeight / line) * 12);
      return { count, height: Math.ceil(count / 12) * line };
    },
    lineHeight: () => line,
    choices: () => 240 * scale,
    inlineArt: () => 120,
    equipment: () => 240,
    encounter: () => 48,
    encounterHeal: () => 160,
  };
}

function pagesFor(state: GameState, scale: number) {
  return paginate(buildStream(state), 600, sizing(scale), { spread: true });
}

describe("choice-specific delayed decision illustrations", () => {
  it.each([["rite_brazier", torchSrc], ["rite_fire", fireSrc], ["rite_strike", baseSrc]])(
    "uses the recorded %s only on the delayed left plate, including reread and reflow", (choiceId, expectedSrc) => {
      const before = { ...createInitialState(), sceneId: "rite", visited: ["rite"], inventory: { fire_mix: 1 } };
      const after = reduce(before, { type: "choose", choiceId });
      expect(after.decisions).toContainEqual({ sceneId: "rite", choiceId });
      expect(after.sceneId).not.toBe("rite");
      const found = new Set<boolean>();
      for (let scale = 0.6; scale <= 1.8; scale += 0.1) {
        const uncommitted = pagesFor(before, scale);
        const pages = pagesFor(after, scale);
        const plateIndex = pages.findIndex((page) => page.blocks.some((block) => block.id === plateId));
        expect(plateIndex).toBeGreaterThan(0);
        expect(pages.flatMap((page) => page.blocks).filter((block) => block.id === plateId)).toHaveLength(1);
        const plate = pages[plateIndex]!;
        const delayed = plateIndex % 2 === 0;
        found.add(delayed);
        expect(Boolean(plate.continuesOnFacingPage)).toBe(delayed);
        const html = render(plate, after);
        expect(html).toContain(delayed ? expectedSrc : baseSrc);
        const priorPlate = uncommitted.find((page) => page.blocks.some((block) => block.id === plateId));
        if (delayed) {
          expect(priorPlate).toBeUndefined();
          // Browsing back to the choice and forward to its historical spread.
          const previous = prevIndex(plateIndex, pages, true);
          expect(nextIndex(previous, pages, true)).toBe(plateIndex);
          expect(render(pages[previous]!, after)).not.toContain(torchSrc);
          expect(render(pages[previous + 1]!, after)).not.toContain(fireSrc);
          expect(render(pages[nextIndex(previous, pages, true)]!, after)).toContain(expectedSrc);
          // No choice record, even on a delayed plate, cannot expose an outcome.
          expect(render(plate, before)).toContain(baseSrc);
        } else {
          expect(priorPlate).toBeDefined();
          expect(render(priorPlate!, before)).toContain(baseSrc);
          expect(html).not.toContain(torchSrc);
          expect(html).not.toContain(fireSrc);
        }
      }
      expect([...found].sort()).toEqual([false, true]);

      // On a phone the picture has its own leaf, only once there is something after the decision.
      for (const scale of [0.6, 1, 1.8]) {
        const leaves = (state: GameState) => paginate(buildStream(state), 600, sizing(scale), { leaves: true });
        expect(leaves(before).some((page) => page.role === "plate")).toBe(false);
        const pages = leaves(after);
        const at = pages.findIndex((page) => page.role === "plate");
        expect(pages.filter((page) => page.role === "plate")).toHaveLength(1);
        expect(pages[at]!.blocks.map((block) => block.id)).toEqual([plateId]);
        expect(pages[at - 1]!.blocks.at(-1)?.kind).toBe("choices");
        expect(pages[at + 1]!.blocks[0]?.sceneId).toBe(after.visited[1]);
        expect(render(pages[at]!, after)).toContain(expectedSrc);
        expect(render(pages[at - 1]!, after)).not.toContain("decision-illustration");
        expect(indexForCursor(pages, "rite", pictureCursor(plateId), 0)).toBe(at);
      }
    },
  );
});
