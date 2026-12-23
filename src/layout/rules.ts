import allowlistFile from "./allowlist.json";
import { decisionIllustration } from "@/content/decisionIllustrations";
import {
  indexForCursor,
  pageContainsCursor,
  reconstructText,
  type Page,
} from "@/engine/paginate";
import { wordTokens } from "@/engine/words";

export type AllowWhen =
  | "gate"
  | "fork"
  | "section-end"
  | "before-fork"
  | "before-section-end"
  | "before-figure"
  | "before-gate"
  | "before-decision"
  | "figure"
  | "plate"
  | "any";

export type AllowlistEntry = {
  section: string;
  rule: string;
  when?: AllowWhen;
  width?: number;
  scale?: number;
  page?: number;
  reason: string;
};

export type Violation = {
  section: string;
  size: number;
  width: number;
  page: number;
  rule: string;
  detail: string;
  picked: boolean;
};

export const ALLOWLIST: AllowlistEntry[] = allowlistFile.entries as AllowlistEntry[];

/** How many typeset lines a measured paragraph occupies. The height is the border box, without the margin under the last line. */
export function textLines(height: number, oneLine: number): number {
  if (oneLine <= 0 || height <= 0) return 0;
  if (height <= oneLine * 1.25) return 1;
  return Math.max(1, Math.round(height / oneLine));
}

function paragraphRole(
  block: Page["blocks"][number],
): "lead" | "prompt" | undefined {
  return block.kind === "paragraph" ? block.decisionRole : undefined;
}

function canon(text: string): string {
  return wordTokens(text).join(" ");
}

function isForkPage(page: Page | undefined): boolean {
  return Boolean(
    page?.blocks.some((block) => block.kind === "choices" && block.weight !== "micro"),
  );
}

function isGatePage(page: Page | undefined): boolean {
  return Boolean(
    page?.blocks.some((block) => block.kind === "equipment" && block.gate),
  );
}

function isFigurePage(page: Page | undefined): boolean {
  return Boolean(
    page &&
      (page.breakReason === "figure moved" ||
        page.blocks.some((block) => block.kind === "illustration")),
  );
}

export function pageTags(pages: Page[], index: number): AllowWhen[] {
  const page = pages[index];
  if (!page) return [];
  const tags: AllowWhen[] = [];
  const next = pages[index + 1];
  if (
    page.role === "plate" ||
    page.breakReason === "section end" ||
    index === pages.length - 1
  ) {
    tags.push("section-end");
  }
  if (isForkPage(page)) tags.push("fork");
  if (isGatePage(page)) tags.push("gate");
  if (isFigurePage(page)) tags.push("figure");
  if (isForkPage(next)) tags.push("before-fork");
  if (next?.role === "plate" || next?.breakReason === "section end") {
    tags.push("before-section-end");
  }
  if (isFigurePage(next)) tags.push("before-figure");
  if (isGatePage(next)) tags.push("before-gate");
  if (
    next?.blocks.some(
      (block) =>
        block.kind === "choices" ||
        (block.kind === "equipment" && block.gate) ||
        (block.kind === "paragraph" && block.decisionRole),
    )
  ) {
    tags.push("before-decision");
  }
  if (page.role === "plate") tags.push("plate");
  return tags;
}

function excused(
  violation: Pick<Violation, "section" | "rule" | "size" | "width" | "page">,
  tags: AllowWhen[],
  allowlist: AllowlistEntry[],
): boolean {
  return allowlist.some((entry) => {
    if (!entry.reason?.trim()) return false;
    if (entry.rule !== violation.rule) return false;
    if (entry.section !== "*" && entry.section !== violation.section) return false;
    if (entry.width != null && entry.width !== violation.width) return false;
    if (entry.scale != null && entry.scale !== violation.size) return false;
    if (entry.page != null && entry.page !== violation.page) return false;
    if (entry.when && entry.when !== "any" && !tags.includes(entry.when)) return false;
    return true;
  });
}

export type LayoutCheckInput = {
  section: string;
  width: number;
  scale: number;
  picked: boolean;
  pages: Page[];
  sources: { sceneId: string; index: number; text: string }[];
  cursors: { sceneId: string; blockId: string }[];
  heights: Record<string, number>;
  lineHeight: number;
  pageHeight?: number;
  allowlist?: AllowlistEntry[];
};

export function checkLayout(input: LayoutCheckInput): Violation[] {
  const allowlist = input.allowlist ?? ALLOWLIST;
  const found: Violation[] = [];
  const push = (page: number, rule: string, detail: string, tags: AllowWhen[] = []) => {
    const violation: Violation = {
      section: input.section,
      size: input.scale,
      width: input.width,
      page,
      rule,
      detail,
      picked: input.picked,
    };
    if (excused(violation, tags, allowlist)) return;
    found.push(violation);
  };

  const flat = input.pages.flatMap((page, pageIndex) =>
    page.blocks.map((block, blockIndex) => ({ block, pageIndex, blockIndex })),
  );

  input.pages.forEach((page, index) => {
    if (page.role === "plate") return;
    const floor = page.breakReason === "widow rule" ? 0.65 : 0.8;
    if ((page.fill ?? 0) >= floor) return;
    const tags = pageTags(input.pages, index);
    push(
      index + 1,
      "short-page",
      `${Math.round((page.fill ?? 0) * 100)}% · ${page.breakReason ?? "filled"}`,
      tags,
    );
  });

  for (let index = 0; index < input.pages.length - 1; index += 1) {
    const left = input.pages[index];
    const right = input.pages[index + 1];
    if (!left || !right) continue;
    if ((left.fill ?? 0) >= 0.35 || (right.fill ?? 0) >= 0.35) continue;
    const tags = [
      ...new Set([...pageTags(input.pages, index), ...pageTags(input.pages, index + 1)]),
    ];
    push(
      index + 1,
      "thin-pair",
      `Pages ${index + 1} and ${index + 2} are both under 35%.`,
      tags,
    );
  }

  const heightAt = (pageIndex: number, blockIndex: number) =>
    input.heights[`${pageIndex}:${blockIndex}`] ?? 0;

  const spreadSkip = (start: number, height: number) => {
    if (!input.pageHeight || height <= 0 || height > input.pageHeight) return;
    const previous = input.pages[start - 1];
    if (previous?.role === "plate" && previous.breakReason === "decision group moved") {
      push(
        start + 1,
        "group-spread",
        "The group moved to the next spread although it fits on the right page of this spread.",
      );
    }
  };

  for (let cursor = 0; cursor < flat.length; cursor += 1) {
    const choice = flat[cursor];
    if (!choice || choice.block.kind !== "choices") continue;
    const ranged = choice.block.choiceStart != null;
    const nextBlock = flat[cursor + 1]?.block;
    const continuesChoices = ranged && nextBlock?.kind === "choices" &&
      nextBlock.sceneId === choice.block.sceneId && nextBlock.choiceStart === choice.block.choiceEnd;
    const parts = [];
    let previous = cursor - 1;
    while (previous >= 0) {
      const earlier = flat[previous]!;
      if (paragraphRole(earlier.block)) {
        parts.push(earlier);
        previous -= 1;
        continue;
      }
      if (earlier.block.kind === "ornament" || input.pages[earlier.pageIndex]?.role === "plate") {
        previous -= 1;
        continue;
      }
      break;
    }
    const misplaced = parts.some((part) => {
      const role = paragraphRole(part.block);
      if (role === "prompt") return part.pageIndex !== choice.pageIndex;
      if (role === "lead") {
        if (part.pageIndex === choice.pageIndex) return false;
        // Same spread facing the boxes, or the page immediately before them.
        return part.pageIndex !== choice.pageIndex - 1;
      }
      return part.pageIndex !== choice.pageIndex;
    });
    if (misplaced && !ranged) {
      push(
        choice.pageIndex + 1,
        "decision-split",
        `The choice in ${choice.block.sceneId} leaves its prompt or crosses a spread.`,
      );
    }
    const start = Math.min(choice.pageIndex, ...parts.map((part) => part.pageIndex));
    if (!ranged) {
      spreadSkip(
        start,
        heightAt(choice.pageIndex, choice.blockIndex) +
          parts.reduce((sum, part) => sum + heightAt(part.pageIndex, part.blockIndex), 0),
      );
    }
    const page = input.pages[choice.pageIndex];
    const first = page?.blocks.find(
      (block) => block.kind === "paragraph" || block.kind === "choices",
    );
    const leadOnPrevious = parts.some(
      (part) =>
        paragraphRole(part.block) === "lead" &&
        part.pageIndex === choice.pageIndex - 1,
    );
    const leadHere = parts.some(
      (part) => paragraphRole(part.block) === "lead" && part.pageIndex === choice.pageIndex,
    );
    const promptOrBoxes =
      first?.kind === "choices" || paragraphRole(first ?? choice.block) === "prompt";
    if (
      promptOrBoxes &&
      !ranged &&
      !leadHere &&
      !leadOnPrevious &&
      parts.some((part) => paragraphRole(part.block) === "lead")
    ) {
      push(
        choice.pageIndex + 1,
        "prompt-without-lead",
        `Page ${choice.pageIndex + 1} opens with the prompt or the boxes, without the lead.`,
      );
    }

    // The plate and following section belong to the end of the entire decision,
    // not to intermediate slices of an oversized list.
    if (continuesChoices) continue;
    const micro = choice.block.weight === "micro";
    if (micro) {
      const next = input.pages[choice.pageIndex + 1];
      const endsPage = page?.blocks.at(-1) === choice.block;
      if (endsPage && (next?.role === "plate" || page?.breakReason === "section end")) {
        push(
          choice.pageIndex + 1,
          "micro-spread",
          `The small choice in ${choice.block.sceneId} ends the spread.`,
        );
      }
      continue;
    }

    if (choice.pageIndex % 2 === 0 && input.pages[choice.pageIndex + 1]?.role !== "plate") {
      push(
        choice.pageIndex + 1,
        "fork-plate",
        `The fork in ${choice.block.sceneId} sits on a left page with no plate opposite.`,
      );
    }
    let nextIndex = choice.pageIndex + 1;
    while (input.pages[nextIndex]?.role === "plate") nextIndex += 1;
    const nextLeaf = input.pages[choice.pageIndex + 1];
    const artwork = decisionIllustration(choice.block.sceneId);
    const facingContinuation = choice.pageIndex % 2 === 1 &&
      nextIndex === choice.pageIndex + 2 &&
      nextLeaf?.role === "plate" && nextLeaf.continuesOnFacingPage === true &&
      Boolean(artwork && nextLeaf.blocks[0]?.id === artwork.plateId) &&
      Boolean(input.pages[nextIndex]?.blocks.length);
    if (nextIndex % 2 !== 0 && !facingContinuation) {
      push(
        choice.pageIndex + 1,
        "fork-left",
        `The section after ${choice.block.sceneId} does not start on a left page.`,
      );
    }
    const following = flat
      .slice(cursor + 1)
      .find((item) => input.pages[item.pageIndex]?.role !== "plate");
    const nextPage = input.pages[nextIndex];
    if (
      following &&
      (!nextPage ||
        following.pageIndex !== nextIndex ||
        nextPage.blocks[0] !== following.block)
    ) {
      push(
        (nextPage ? nextIndex : choice.pageIndex) + 1,
        "fork-top",
        `The text after ${choice.block.sceneId} does not start at the top of the next reading page.`,
      );
    }
  }

  for (const item of flat) {
    if (item.block.kind !== "equipment" || !item.block.gate) continue;
    const lead = [...flat]
      .slice(0, flat.indexOf(item))
      .reverse()
      .find(
        (entry) =>
          entry.block.kind === "paragraph" && entry.block.sceneId === item.block.sceneId,
      );
    if (lead && lead.pageIndex !== item.pageIndex) {
      push(
        item.pageIndex + 1,
        "decision-split",
        `The equipment gate in ${item.block.sceneId} is not on the same page as its lead.`,
      );
    }
    const start = lead?.pageIndex ?? item.pageIndex;
    spreadSkip(
      start,
      heightAt(item.pageIndex, item.blockIndex) +
        (lead ? heightAt(lead.pageIndex, lead.blockIndex) : 0),
    );
  }

  const seenFigure = new Map<string, number>();
  for (const item of flat) {
    if (item.block.kind !== "illustration" && item.block.kind !== "encounter") continue;
    const key = item.block.id;
    const first = seenFigure.get(key);
    if (first != null && first !== item.pageIndex) {
      push(
        item.pageIndex + 1,
        "split-block",
        `${item.block.kind === "encounter" ? "Event marker" : "Figure"} ${key} continues on another page.`,
      );
    } else {
      seenFigure.set(key, item.pageIndex);
    }
  }

  const groups = new Map<string, { page: number; height: number }[]>();
  for (const item of flat) {
    if (item.block.kind !== "paragraph" || item.block.index == null) continue;
    const key = `${item.block.sceneId}:${item.block.index}`;
    const height = input.heights[`${item.pageIndex}:${item.blockIndex}`] ?? 0;
    const list = groups.get(key) ?? [];
    list.push({ page: item.pageIndex + 1, height });
    groups.set(key, list);
  }
  for (const [key, fragments] of groups) {
    if (fragments.length < 2) continue;
    for (const fragment of fragments) {
      const lines = textLines(fragment.height, input.lineHeight);
      if (lines < 2) {
        push(
          fragment.page,
          "widow",
          `${key} leaves ${lines} line on page ${fragment.page}.`,
        );
      }
    }
  }

  for (const source of input.sources) {
    const rebuilt = canon(reconstructText(input.pages, source.sceneId, source.index));
    if (rebuilt !== canon(source.text)) {
      push(
        0,
        "round-trip",
        `${source.sceneId} paragraph ${source.index} does not match the manuscript.`,
      );
    }
  }

  for (const cursor of input.cursors) {
    const index = indexForCursor(input.pages, cursor.sceneId, cursor.blockId, 0);
    const page = input.pages[index];
    if (!page || !pageContainsCursor(page, cursor.sceneId, cursor.blockId, 0)) {
      push(
        index + 1,
        "position",
        `${cursor.sceneId} ${cursor.blockId} is not on the page opened for that block.`,
      );
    }
  }

  return found;
}

export function placementKey(pages: Page[]): string {
  return pages
    .map((page, index) =>
      page.blocks
        .map((block) => {
          if (block.kind === "paragraph") {
            return `p:${block.sceneId}:${block.index}:${block.wordOffset ?? 0}:${block.text ?? ""}`;
          }
          if (block.kind === "choices" && block.choiceStart != null) {
            return `choices:${block.sceneId}:${block.id}:${block.choiceStart}:${block.choiceEnd}`;
          }
          return `${block.kind}:${block.sceneId}:${block.id}`;
        })
        .join("|") + `@${index}`,
    )
    .join("\n");
}
