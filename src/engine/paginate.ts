import { wordTokens } from "./words";
import type { StreamBlock } from "./reading";

export type PageBlock = StreamBlock & {
  wordOffset?: number;
  text?: string;
};

export type Page = {
  blocks: PageBlock[];
  fallbackScroll?: boolean;
};

export type Measurer = {
  heading: (block: Extract<StreamBlock, { kind: "heading" }>) => number;
  paragraph: (text: string, dropCap: boolean) => number;
  fitWords: (
    text: string,
    dropCap: boolean,
    maxHeight: number,
  ) => { count: number; height: number };
  inlineArt: () => number;
  choices: (block: Extract<StreamBlock, { kind: "choices" }>) => number;
  equipment: () => number;
  encounter: () => number;
  encounterHeal: () => number;
};

const MIN_LINES = 72;

export function paginate(
  blocks: StreamBlock[],
  pageHeight: number,
  measure: Measurer,
): Page[] {
  if (pageHeight < 200) {
    return [{ blocks, fallbackScroll: true }];
  }

  const pages: Page[] = [];
  let current: PageBlock[] = [];
  let used = 0;

  const flush = () => {
    if (!current.length) return;
    pages.push({ blocks: current });
    current = [];
    used = 0;
  };

  const placeAtomic = (block: PageBlock, height: number) => {
    if (used > 0 && used + height > pageHeight) flush();
    const fit = Math.min(height, pageHeight);
    current.push(block);
    used += fit;
    if (used >= pageHeight - 4) flush();
  };

  for (const block of blocks) {
    if (block.kind === "unwritten" || (block.kind === "illustration" && block.layout === "full")) {
      flush();
      pages.push({ blocks: [block] });
      continue;
    }

    if (block.kind === "illustration") {
      placeAtomic(block, measure.inlineArt());
      continue;
    }

    if (block.kind === "heading") {
      const height = measure.heading(block);
      if (used > 0 && used + height + MIN_LINES > pageHeight) flush();
      current.push(block);
      used += height;
      continue;
    }

    if (block.kind === "choices") {
      placeAtomic(block, measure.choices(block));
      continue;
    }

    if (block.kind === "equipment") {
      placeAtomic(block, measure.equipment());
      continue;
    }

    if (block.kind === "encounter") {
      const height = measure.encounter();
      if (used > 0 && used + height + MIN_LINES > pageHeight) flush();
      current.push(block);
      used += height;
      if (used >= pageHeight - 4) flush();
      continue;
    }

    if (block.kind === "encounterHeal") {
      placeAtomic(block, measure.encounterHeal());
      continue;
    }

    if (block.kind !== "paragraph") continue;

    let remainingText = block.text;
    let wordOffset = 0;
    let dropCap = block.dropCap;

    while (remainingText) {
      let remaining = pageHeight - used;
      if (remaining < MIN_LINES && used > 0) {
        flush();
        remaining = pageHeight;
      }

      const fullHeight = measure.paragraph(remainingText, dropCap);
      if (fullHeight <= remaining) {
        current.push({
          ...block,
          text: remainingText,
          dropCap,
          wordOffset,
        });
        used += fullHeight;
        break;
      }

      const fitted = measure.fitWords(remainingText, dropCap, remaining);
      if (fitted.count <= 0) {
        if (used === 0) {
          const tokens = wordTokens(remainingText);
          const count = Math.max(1, tokens.length);
          current.push({
            ...block,
            text: tokens.slice(0, count).join(" "),
            dropCap,
            wordOffset,
          });
          break;
        }
        flush();
        continue;
      }

      const tokens = wordTokens(remainingText);
      let take = fitted.count;
      if (take < tokens.length) {
        const minKeep = Math.max(MIN_LINES, Math.round(pageHeight * 0.22));
        const remainderHeight = measure.paragraph(
          tokens.slice(take).join(" "),
          false,
        );
        if (remainderHeight < minKeep) {
          while (take > (used > 0 ? 0 : 1)) {
            const next = tokens.slice(take).join(" ");
            if (!next || measure.paragraph(next, false) >= minKeep) break;
            take -= 1;
          }
          if (take <= 0) {
            flush();
            continue;
          }
        }
      }

      current.push({
        ...block,
        text: tokens.slice(0, take).join(" "),
        dropCap,
        wordOffset,
      });
      wordOffset += take;
      remainingText = tokens.slice(take).join(" ");
      dropCap = false;
      flush();
    }
  }

  flush();
  return pages.length ? pages : [{ blocks: [] }];
}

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
    if (pages[index]?.blocks.some((block) => block.sceneId === sceneId)) {
      return index;
    }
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

export function isExclusivePage(page?: Page): boolean {
  return page?.blocks[0]?.kind === "unwritten";
}

export function snapIndex(index: number, pages: Page[], spread: boolean): number {
  const clamped = Math.max(0, Math.min(index, Math.max(0, pages.length - 1)));
  if (!spread) return clamped;
  if (isExclusivePage(pages[clamped])) return clamped;
  if (clamped % 2 === 1 && isExclusivePage(pages[clamped - 1])) return clamped;
  if (clamped % 2 === 0 && isExclusivePage(pages[clamped + 1])) return clamped;
  return clamped - (clamped % 2);
}

export function isAtEnd(index: number, pages: Page[], spread: boolean): boolean {
  if (!pages.length) return false;
  const start = snapIndex(index, pages, spread);
  const last = pages.length - 1;
  if (start >= last) return true;
  if (!spread) return start >= last;
  if (isExclusivePage(pages[start])) return start >= last;
  if (isExclusivePage(pages[start + 1])) return false;
  return start + 1 >= last;
}

export function nextIndex(index: number, pages: Page[], spread: boolean): number {
  const start = snapIndex(index, pages, spread);
  if (isAtEnd(start, pages, spread)) return start;
  if (!spread) return start + 1;
  if (isExclusivePage(pages[start]) || isExclusivePage(pages[start + 1])) {
    return start + 1;
  }
  return start + 2;
}

export function prevIndex(index: number, pages: Page[], spread: boolean): number {
  const start = snapIndex(index, pages, spread);
  if (!spread) return Math.max(0, start - 1);
  if (isExclusivePage(pages[start])) {
    return snapIndex(Math.max(0, start - 1), pages, spread);
  }
  return Math.max(0, start - 2);
}
