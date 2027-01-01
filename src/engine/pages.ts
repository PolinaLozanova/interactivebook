import type { StreamBlock } from "./reading";
import { wordTokens } from "./words";

export type PageBlock = StreamBlock & {
  wordOffset?: number;
  text?: string;
};

/** What stands on the screen at once. */
export type Page = { blocks: PageBlock[] };

export function pageContainsCursor(
  page: Page,
  sceneId: string,
  blockId: string,
  word: number,
): boolean {
  return page.blocks.some((block) => {
    if (block.sceneId !== sceneId) return false;
    if (block.kind === "paragraph") {
      if (blockId !== `p:${block.index}` && blockId !== "start") return false;
      const start = block.wordOffset ?? 0;
      const count = wordTokens(block.text).length;
      if (blockId === "start") return start === 0;
      return word >= start && word < start + Math.max(count, 1);
    }
    if (blockId === "start") return true;
    if (block.kind === "choices" && blockId === "choices") {
      return word >= (block.choiceStart ?? 0) && word < (block.choiceEnd ?? Infinity);
    }
    return block.kind === blockId || block.id.endsWith(`:${blockId}`);
  });
}

export function indexForCursor(
  pages: Page[],
  sceneId: string,
  blockId: string,
  word: number,
): number {
  const found = pages.findIndex((page) =>
    pageContainsCursor(page, sceneId, blockId, word),
  );
  if (found >= 0) return found;
  for (let index = pages.length - 1; index >= 0; index -= 1) {
    const page = pages[index];
    if (page?.blocks.some((block) => block.sceneId === sceneId)) return index;
  }
  return Math.max(0, pages.length - 1);
}

export function reconstructText(pages: Page[], sceneId: string, index: number): string {
  return pages
    .flatMap((page) => page.blocks)
    .filter(
      (block): block is PageBlock & { kind: "paragraph"; text: string } =>
        block.kind === "paragraph" &&
        block.sceneId === sceneId &&
        block.index === index,
    )
    .map((block) => block.text)
    .join(" ");
}
