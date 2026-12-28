import { authorizationIllustration, decisionIllustration, equipmentIllustration } from "@/content/decisionIllustrations";
import { START_SCENE_ID } from "@/content/scenes";
import { annotateStream, type StreamBlock } from "./reading";
import { wordTokens } from "./words";

export type PageBlock = StreamBlock & {
  wordOffset?: number;
  text?: string;
};

export type PageBreakReason =
  | "decision group moved"
  | "widow rule"
  | "figure moved"
  | "scene boundary"
  | "section end"
  | "filled";

export type Page = {
  blocks: PageBlock[];
  fallbackScroll?: boolean;
  role?: "text" | "plate";
  continuesOnFacingPage?: boolean;
  /** Share of the page box that the blocks occupy, from 0 to 1. */
  fill?: number;
  breakReason?: PageBreakReason;
  /** Set on a mid-section page that stopped early. */
  flag?: string;
};

export type Measurer = {
  heading: (block: Extract<StreamBlock, { kind: "heading" }>) => number;
  paragraph: (
    text: string,
    dropCap: boolean,
    dialogue?: boolean,
    continued?: boolean,
  ) => number;
  fitWords: (
    text: string,
    dropCap: boolean,
    maxHeight: number,
    dialogue?: boolean,
    continued?: boolean,
  ) => { count: number; height: number };
  lineHeight?: () => number;
  inlineArt: () => number;
  sceneDivider?: () => number;
  choices: (block: Extract<StreamBlock, { kind: "choices" }>) => number;
  choiceCount?: (block: Extract<StreamBlock, { kind: "choices" }>) => number;
  equipment: () => number;
  encounter: () => number;
  encounterHeal: () => number;
  /** Top and bottom margins of the block last measured. Omitted margins count as zero. */
  edges?: () => { before: number; after: number };
};

export type PaginateOptions = {
  spread?: boolean;
  /**
   * One leaf at a time, on a phone: the picture of a decision gets its own leaf between the
   * decision and what follows it. Before there is anything to follow, there is no such leaf.
   */
  leaves?: boolean;
};

/** Below this share a page counts as thin in the layout check. */
const CLOSING_PAGE_MIN = 0.35;

const SENTENCE_END = /[.!?…]["«»“”']*$/u;

function lastSentenceTake(tokens: string[], take: number): number {
  for (let index = take; index >= 1; index -= 1) {
    if (SENTENCE_END.test(tokens[index - 1] ?? "")) return index;
  }
  return 0;
}

/**
 * The button that closes the book sits under the last text and is not a block of the stream.
 * When the last page has no room for it, the closing paragraphs move with it to one more page.
 */
export function withRoomAtEnd(pages: Page[], pageHeight: number, needed: number): Page[] {
  const last = pages.at(-1);
  if (!last || last.fallbackScroll || needed <= 0 || pageHeight <= 0) return pages;
  const picture = last.blocks.some((block) => block.kind !== "paragraph" && block.kind !== "heading" && block.kind !== "choices");
  const full = picture || last.role === "plate" ? last.blocks.length > 0 : (last.fill ?? 0) * pageHeight + needed > pageHeight;
  if (!full) return pages;
  const movable = last.role !== "plate" && last.blocks.length > 3 &&
    last.blocks.slice(-2).every((block) => block.kind === "paragraph");
  const moved = movable ? last.blocks.slice(-2) : [];
  const closing: Page = { blocks: moved, role: "text", fill: moved.length ? 0.2 : 0, breakReason: "section end" };
  return [...pages.slice(0, -1), moved.length ? { ...last, blocks: last.blocks.slice(0, -2) } : last, closing];
}

function flagPages(pages: Page[]) {
  pages.forEach((page, index) => {
    if (page.role === "plate") return;
    const fill = page.fill ?? 0;
    const fork = page.blocks.some(
      (block) => block.kind === "choices" && block.weight !== "micro",
    );
    const excused =
      fork ||
      index === pages.length - 1 ||
      page.breakReason === "section end" ||
      page.breakReason === "figure moved" ||
      page.breakReason === "scene boundary";
    const shortAt = page.breakReason === "widow rule" ? 0.65 : 0.8;
    if (!excused && fill < shortAt) {
      page.flag = page.breakReason === "widow rule" ? "under 65%" : "under 80%";
    }
  });
}

function linePx(measure: Measurer): number {
  if (measure.lineHeight) return Math.max(1, measure.lineHeight());
  return Math.max(1, measure.paragraph("Аа", false));
}

export function paginate(
  blocks: StreamBlock[],
  pageHeight: number,
  measure: Measurer,
  options?: PaginateOptions,
): Page[] {
  const prepared = annotateStream(blocks);
  if (pageHeight < 200) {
    return [{ blocks: prepared, fallbackScroll: true, fill: 1, breakReason: "filled" }];
  }
  const spread = Boolean(options?.spread);
  const leaves = Boolean(options?.leaves) && !spread;
  const widow = linePx(measure) * 2;
  const floor = pageHeight / 3;

  const openingLeaf: Page = { blocks: [], role: "plate", fill: 0, breakReason: "section end" };
  const pages: Page[] =
    spread && prepared[0]?.sceneId === START_SCENE_ID ? [openingLeaf] : [];
  let current: PageBlock[] = [];
  let used = 0;
  /** Bottom margin of the last block. It is not part of `used` until another block follows. */
  let pendingAfter = 0;
  const held: PageBlock[] = [];

  const flush = (reason: PageBreakReason = "filled") => {
    if (!current.length) return;
    const fill = pageHeight > 0 ? Math.min(1, used / pageHeight) : 0;
    pages.push({ blocks: current, role: "text", fill, breakReason: reason });
    current = [];
    used = 0;
    pendingAfter = 0;
  };

  const blockHeight = (block: PageBlock) => {
    if (block.kind === "heading") return measure.heading(block);
    if (block.kind === "paragraph") {
      return measure.paragraph(
        block.text ?? "",
        block.dropCap,
        block.dialogue,
        (block.wordOffset ?? 0) > 0,
      );
    }
    if (block.kind === "choices") return measure.choices(block);
    if (block.kind === "illustration") return measure.inlineArt();
    if (block.kind === "sceneDivider") return measure.sceneDivider?.() ?? linePx(measure) * 1.5;
    if (block.kind === "equipment") return measure.equipment();
    if (block.kind === "encounter") return measure.encounter();
    if (block.kind === "encounterHeal") return measure.encounterHeal();
    return 0;
  };

  const edge = () => measure.edges?.() ?? { before: 0, after: 0 };

  const boxFor = (block: PageBlock) => ({
    height: blockHeight(block),
    ...edge(),
  });

  const opening = () => (current.length > 0 ? pendingAfter : 0);

  /** Space left under the last visible edge, before this block's own top margin. */
  const room = () => pageHeight - used - opening();

  const commit = (block: PageBlock, box = boxFor(block)) => {
    used += opening() + box.before + box.height;
    pendingAfter = box.after;
    current.push(block);
  };

  /** Visible stack: top margin, border boxes, and the margins between the parts. */
  const spanOf = (parts: PageBlock[]) => {
    let height = 0;
    let before = 0;
    let after = 0;
    parts.forEach((part, index) => {
      const box = boxFor(part);
      if (index === 0) {
        before = box.before;
        height = box.height;
      } else {
        height += after + box.before + box.height;
      }
      after = box.after;
    });
    return { height, before, after };
  };

  const fits = (box: { height: number; before: number }) =>
    box.before + box.height <= room();

  const plateArt = () => {
    let passedStart = false;
    for (let index = pages.length - 1; index >= 0; index -= 1) {
      const page = pages[index];
      if (!page || page.role === "plate") break;
      if (passedStart) break;
      for (let inner = page.blocks.length - 1; inner >= 0; inner -= 1) {
        const block = page.blocks[inner];
        if (block?.kind === "illustration") return block;
      }
      if (page.blocks.some((block) => block.sectionStart)) passedStart = true;
    }
    return undefined;
  };

  const makePlate = (reason: PageBreakReason = "section end"): Page => {
    const art = plateArt();
    const sceneId =
      art?.sceneId ?? pages.at(-1)?.blocks.at(-1)?.sceneId ?? "plate";
    if (art?.kind === "illustration") {
      return {
        role: "plate",
        fill: 0,
        breakReason: reason,
        blocks: [
          {
            ...art,
            id: `${sceneId}:plate`,
            layout: "full",
            opening: false,
          },
        ],
      };
    }
    return {
      role: "plate",
      fill: 0,
      breakReason: reason,
      blocks: [{ id: `${sceneId}:ornament`, kind: "ornament", sceneId }],
    };
  };

  const keepWithNext = () => {
    const pulled: PageBlock[] = [];
    while (current.at(-1)?.kind === "heading" || current.at(-1)?.kind === "sceneDivider") {
      pulled.unshift(current.pop()!);
    }
    flush("widow rule");
    for (const entry of pulled) commit(entry);
  };

  const openSection = (block: PageBlock) => {
    if (!block.sectionStart) return;
    if (used > 0) {
      const sceneId = [...current].reverse().find((entry) => entry.sceneId)?.sceneId;
      flush(
        sceneId && sceneId !== block.sceneId ? "scene boundary" : "section end",
      );
    }
    const previousPage = pages.at(-1);
    if (
      spread && pages.length % 2 === 1 &&
      previousPage !== openingLeaf && !previousPage?.continuesOnFacingPage
    ) {
      pages.push(makePlate());
    }
  };

  const placeAtomic = (block: PageBlock) => {
    const box = boxFor(block);
    if (current.length > 0 && !fits(box)) {
      if (used < floor && block.kind !== "choices") keepWithNext();
      if (current.length > 0 && !fits(box)) flush();
    }
    if (current.length === 0 && box.before + box.height > pageHeight) {
      pages.push({
        blocks: [block],
        fallbackScroll: true,
        role: "text",
        fill: 1,
        breakReason: "filled",
      });
      return;
    }
    commit(block, box);
    if (used >= pageHeight - 4) flush();
  };

  const placeParagraph = (block: Extract<StreamBlock, { kind: "paragraph" }>) => {
    let remainingText = block.text;
    let wordOffset = 0;
    let dropCap = block.dropCap;
    const dialogue = block.dialogue;

    while (remainingText) {
      const hasPrecedingText = used > 0 && !(current.length === 1 && current[0]?.kind === "sceneDivider");
      const continued = wordOffset > 0;
      const height = measure.paragraph(
        remainingText,
        dropCap,
        dialogue,
        continued,
      );
      const box = { height, ...edge() };
      if (fits(box)) {
        commit(
          {
            ...block,
            text: remainingText,
            dropCap,
            wordOffset,
          },
          box,
        );
        if (used >= pageHeight - 4) flush();
        break;
      }

      const remaining = room() - box.before;
      if (remaining < widow && hasPrecedingText) {
        keepWithNext();
        continue;
      }

      const fitted = measure.fitWords(
        remainingText,
        dropCap,
        Math.max(0, remaining),
        dialogue,
        continued,
      );
      if (fitted.count <= 0) {
        if (!hasPrecedingText) {
          const tokens = wordTokens(remainingText);
          const count = Math.max(1, tokens.length);
          const placed = tokens.slice(0, count).join(" ");
          const placedHeight = measure.paragraph(
            placed,
            dropCap,
            dialogue,
            continued,
          );
          commit(
            {
              ...block,
              text: placed,
              dropCap,
              wordOffset,
            },
            { height: placedHeight, ...edge() },
          );
          break;
        }
        keepWithNext();
        continue;
      }

      const tokens = wordTokens(remainingText);
      let take = fitted.count;
      const minKeep = widow;
      if (take < tokens.length) {
        const sentenceTake = lastSentenceTake(tokens, take);
        if (sentenceTake > 0) {
          const sentenceHeight = measure.paragraph(
            tokens.slice(0, sentenceTake).join(" "),
            dropCap,
            dialogue,
            continued,
          );
          if (sentenceHeight >= minKeep || !hasPrecedingText) take = sentenceTake;
        }
        const remainderHeight = measure.paragraph(
          tokens.slice(take).join(" "),
          false,
          dialogue,
          true,
        );
        if (remainderHeight > 0 && remainderHeight < widow) {
          while (take > (hasPrecedingText ? 0 : 1)) {
            const rest = tokens.slice(take).join(" ");
            if (!rest || measure.paragraph(rest, false, dialogue, true) >= widow)
              break;
            take -= 1;
          }
        }
        // A phone leaf ends with a full line, not in the middle of one, unless the sentence ends there.
        if (leaves && take > 1 && !SENTENCE_END.test(tokens[take - 1] ?? "")) {
          const upTo = (count: number) =>
            measure.paragraph(tokens.slice(0, count).join(" "), dropCap, dialogue, continued);
          let cut = take;
          while (cut > 1 && upTo(cut + 1) <= upTo(cut)) cut -= 1;
          if (cut > 1) take = cut;
        }
        const fragment = tokens.slice(0, Math.max(take, 0)).join(" ");
        const fragmentHeight = fragment
          ? measure.paragraph(fragment, dropCap, dialogue, continued)
          : 0;
        const fragmentBox = { height: fragmentHeight, ...edge() };
        if (
          hasPrecedingText &&
          used + opening() + fragmentBox.before + fragmentHeight < floor &&
          fragmentHeight < floor &&
          box.before + height <= pageHeight
        ) {
          keepWithNext();
          continue;
        }
        if (hasPrecedingText && (take <= 0 || fragmentHeight < minKeep)) {
          keepWithNext();
          continue;
        }
        if (take <= 0) {
          flush();
          continue;
        }
      }

      const placed = tokens.slice(0, take).join(" ");
      const placedHeight = measure.paragraph(
        placed,
        dropCap,
        dialogue,
        continued,
      );
      commit(
        {
          ...block,
          text: placed,
          dropCap,
          wordOffset,
        },
        { height: placedHeight, ...edge() },
      );
      wordOffset += take;
      remainingText = tokens.slice(take).join(" ");
      dropCap = false;
      flush();
    }
  };

  const placeGroup = (pieces: PageBlock[]) => {
    for (const piece of pieces) commit(piece);
  };

  /**
   * The packing spread always opens on a left page. If the story before it spills
   * only a few lines onto the right page, share the last blocks of the left page
   * so the reader does not turn past two nearly empty pages.
   */
  const balanceClosingPage = () => {
    const left = pages.at(-1);
    if (!spread || pages.length % 2 === 0 || left?.role !== "text" || left.fallbackScroll) return;
    const target = pageHeight * CLOSING_PAGE_MIN;
    if (!current.length || used >= target) return;
    const leftFloor = pageHeight * (left.breakReason === "widow rule" ? 0.65 : 0.8);
    const stackHeight = (parts: PageBlock[]) => {
      const box = spanOf(parts);
      return box.before + box.height;
    };
    const leftBlocks = [...left.blocks];
    let rightBlocks = [...current];
    while (leftBlocks.length > 1 && stackHeight(rightBlocks) < target) {
      const moved = leftBlocks.at(-1)!;
      const first = rightBlocks[0]!;
      if (moved.kind !== "paragraph" || moved.decisionRole || leftBlocks.at(-2)?.kind === "heading" ||
          leftBlocks.at(-2)?.kind === "sceneDivider") return;
      const splitHere = first.kind === "paragraph" && first.id === moved.id;
      const joined: PageBlock[] = splitHere
        ? [{ ...moved, text: `${moved.text} ${first.text}` }, ...rightBlocks.slice(1)]
        : [moved, ...rightBlocks];
      leftBlocks.pop();
      if (stackHeight(leftBlocks) < leftFloor || stackHeight(joined) > pageHeight) return;
      rightBlocks = joined;
    }
    if (stackHeight(rightBlocks) < target) return;
    left.blocks = leftBlocks;
    left.fill = stackHeight(leftBlocks) / pageHeight;
    current = [];
    used = 0;
    pendingAfter = 0;
    for (const block of rightBlocks) commit(block);
  };

  /** A leaf with nothing but the picture, read before the text that follows. */
  const pushPicture = (plateId: string, sceneId: string) => {
    pages.push({
      role: "plate",
      continuesOnFacingPage: true,
      fill: 0,
      breakReason: "section end",
      blocks: [{ id: plateId, kind: "ornament", sceneId }],
    });
  };

  const placeFacingGroup = (
    parts: PageBlock[], tail: PageBlock, plate: boolean, hasContinuation = false,
  ) => {
    const leads = parts.filter(
      (part) => part.kind === "paragraph" && part.decisionRole === "lead",
    );
    const rest = parts.filter(
      (part) => !(part.kind === "paragraph" && part.decisionRole === "lead"),
    );
    const leadBox = spanOf(leads);
    const tailBox = spanOf([...rest, tail]);
    const together = spanOf([...parts, tail]);
    const visible = (box: { before: number; height: number }) => box.before + box.height;
    const art = tail.kind === "choices" ? decisionIllustration(tail.sceneId)
      : tail.kind === "equipment" ? equipmentIllustration(tail.sceneId) : undefined;
    // The equipment and map spreads are deliberate prologue exceptions.
    if (spread && art && tail.sceneId === "prologue_equipment" &&
        visible(together) <= pageHeight) {
      if (pages.length % 2 === 1 || visible(together) > room()) {
        balanceClosingPage();
        if (current.length > 0) flush("decision group moved");
        if (pages.length % 2 === 1) {
          const facing = makePlate("decision group moved");
          if (tail.kind === "equipment" && facing.blocks[0]?.kind === "ornament") {
            facing.blocks = [{ id: authorizationIllustration.plateId, kind: "ornament", sceneId: tail.sceneId }];
          }
          pages.push(facing);
        }
      }
      placeGroup([...parts, tail]);
      flush("section end");
      pages.push({
        role: "plate",
        fill: 0,
        breakReason: "section end",
        blocks: [{ id: art.plateId, kind: "ornament", sceneId: tail.sceneId }],
      });
      return;
    }
    const canSplit =
      spread && leads.length > 0 && rest.length > 0 && visible(tailBox) <= pageHeight;

    const placeClosingPlate = () => {
      if (!plate || !spread) return;
      const onRight = pages.length % 2 === 1;
      if (art && (tail.kind === "equipment" || tail.sceneId !== "prologue_equipment")) {
        // A right-hand decision gets its image on the next left leaf only
        // when there is revealed continuation to read on the facing page.
        if (onRight || hasContinuation) {
          pages.push({
            role: "plate",
            continuesOnFacingPage: !onRight,
            fill: 0,
            breakReason: "section end",
            blocks: [{ id: art.plateId, kind: "ornament", sceneId: tail.sceneId }],
          });
        }
      } else if (onRight) {
        pages.push(makePlate());
      }
    };

    const close = () => {
      if (leaves && art && hasContinuation) {
        flush("section end");
        pushPicture(art.plateId, tail.sceneId);
        return;
      }
      if (!plate) {
        if (used >= pageHeight - 4) flush("filled");
        return;
      }
      flush("section end");
      placeClosingPlate();
    };

    // A long decision must still read like a book. Move the lead as ordinary
    // prose, keep prompt+choices together when possible, and otherwise break
    // only between complete, measured choice rows (never inside a button).
    const placeOversizedChoices = () => {
      if (tail.kind !== "choices" || !measure.choiceCount) return false;
      const count = measure.choiceCount(tail);
      if (count < 1) return false;
      for (const lead of leads) {
        if (lead.kind === "paragraph") placeParagraph(lead);
      }
      let prefix = [...rest];
      let start = 0;
      while (start < count) {
        const slice = (end: number): PageBlock => ({
          ...tail,
          choiceStart: start,
          choiceEnd: end,
          sectionStart: start === 0 && tail.sectionStart,
        });
        // Prefer a complete list on the next leaf over splitting it solely
        // to fill the tiny remainder after the lead.
        const whole = spanOf([...prefix, slice(count)]);
        // Leave a small buffer for browser subpixel rounding and text wrapping.
        const safeRoom = () => room() - 8;
        if (visible(whole) <= pageHeight - 8 && visible(whole) > safeRoom() && current.length) {
          flush("decision group moved");
        }
        let end = count;
        while (end > start && visible(spanOf([...prefix, slice(end)])) > safeRoom()) end -= 1;
        // Avoid leaving a single last option alone on a later page if two fit.
        if (count - end === 1 && end - start > 2) end -= 1;
        if (end === start && current.length) {
          flush("decision group moved");
          continue;
        }
        if (end === start && prefix.length) {
          // Even prompt + one row cannot fit: retain all prose, then try the row.
          for (const part of prefix) {
            if (part.kind === "paragraph") placeParagraph(part);
            else placeAtomic(part);
          }
          prefix = [];
          continue;
        }
        if (end === start) {
          // Only an individually taller-than-page control is unbreakable.
          placeAtomic(slice(start + 1));
          start += 1;
          continue;
        }
        placeGroup([...prefix, slice(end)]);
        prefix = [];
        start = end;
        if (start < count) flush("decision group moved");
      }
      close();
      return true;
    };

    const pullHeadings = () => {
      const pulled: PageBlock[] = [];
      while (current.at(-1)?.kind === "heading") pulled.unshift(current.pop()!);
      const stay = [...current];
      current = [];
      used = 0;
      pendingAfter = 0;
      for (const block of stay) commit(block);
      return pulled;
    };

    if (visible(together) <= room()) {
      placeGroup([...parts, tail]);
      close();
      return;
    }

    // A small leaf fills up with prose first; only the question and its answers stay together.
    if (leaves && placeOversizedChoices()) return;

    if (visible(together) > pageHeight && (!canSplit || visible(leadBox) > pageHeight) &&
        placeOversizedChoices()) return;

    const onLeft = spread && pages.length % 2 === 0;
    if (canSplit && onLeft && visible(leadBox) <= room()) {
      placeGroup(leads);
      flush("decision group moved");
      placeGroup([...rest, tail]);
      close();
      return;
    }

    if (onLeft && visible(together) <= pageHeight) {
      const pulled = pullHeadings();
      const bundled = spanOf([...pulled, ...parts, tail]);
      if (pulled.length === 0 || visible(bundled) <= pageHeight) {
        if (used > 0) flush("decision group moved");
        placeGroup([...pulled, ...parts, tail]);
      } else {
        placeGroup(pulled);
        if (used > 0) flush("decision group moved");
        placeGroup([...parts, tail]);
      }
      close();
      return;
    }

    const onRight = spread && pages.length % 2 === 1;
    // Right page with a short remainder before a decision group:
    // 1) spill trailing lines back to the left page so the whole group fits here;
    // 2) otherwise park the lead in the remaining space and move prompt+boxes.
    if (
      onRight &&
      used > 0 &&
      visible(together) > room()
    ) {
      const left = pages[pages.length - 1];
      if (left && left.role === "text" && visible(together) <= pageHeight) {
        const leftBlocks = [...left.blocks];
        const rightBlocks = [...current];
        while (rightBlocks.length > 0) {
          if (rightBlocks[0]?.kind === "sceneDivider") break;
          const trial = [...leftBlocks, rightBlocks[0]!];
          if (visible(spanOf(trial)) > pageHeight - 4) break;
          leftBlocks.push(rightBlocks.shift()!);
        }
        const rightHeight = rightBlocks.length ? visible(spanOf(rightBlocks)) : 0;
        if (visible(together) <= pageHeight - rightHeight) {
          left.blocks = leftBlocks;
          left.fill = Math.min(1, visible(spanOf(leftBlocks)) / pageHeight);
          current = [];
          used = 0;
          pendingAfter = 0;
          for (const block of rightBlocks) commit(block);
          if (visible(together) <= room()) {
            placeGroup([...parts, tail]);
            close();
            return;
          }
        }
      }
      if (canSplit && visible(leadBox) <= room() && visible(tailBox) <= pageHeight) {
        placeGroup(leads);
        flush("decision group moved");
        placeGroup([...rest, tail]);
        close();
        return;
      }
    }

    if (used > 0) {
      const pulled = pullHeadings();
      const bundled = spanOf([...pulled, ...parts, tail]);
      if (pulled.length > 0 && visible(bundled) <= pageHeight) {
        if (used > 0) flush("decision group moved");
        placeGroup([...pulled, ...parts, tail]);
        close();
        return;
      }
      placeGroup(pulled);
      if (used > 0) flush("decision group moved");
    }

    if (visible(together) <= pageHeight) {
      placeGroup([...parts, tail]);
      close();
      return;
    }
    if (canSplit && visible(leadBox) <= pageHeight && (!spread || pages.length % 2 === 0)) {
      placeGroup(leads);
      flush("decision group moved");
      placeGroup([...rest, tail]);
      close();
      return;
    }
    if (placeOversizedChoices()) return;
    pages.push({
      blocks: [...parts, tail],
      fallbackScroll: true,
      role: "text",
      fill: 1,
      breakReason: plate ? "section end" : "decision group moved",
    });
    if (leaves && art && hasContinuation) pushPicture(art.plateId, tail.sceneId);
    placeClosingPlate();
  };

  for (let index = 0; index < prepared.length; index += 1) {
    const block = prepared[index]!;
    const upcoming = prepared[index + 1];
    const decisionPart = block.kind === "paragraph" && Boolean(block.decisionRole);
    if (block.sectionStart && !decisionPart) openSection(block);

    if (decisionPart) {
      if (held.length === 0 && block.sectionStart) openSection(block);
      held.push(block);
      continue;
    }

    if (block.kind === "choices") {
      const fork = block.weight !== "micro";
      placeFacingGroup(
        held.splice(0, held.length), block, fork && spread,
        Boolean(upcoming),
      );
      continue;
    }

    if (block.kind === "ornament") continue;

    if (block.kind === "sceneDivider") {
      const box = boxFor(block);
      if (upcoming?.kind === "paragraph") {
        const next = boxFor(upcoming);
        const minimum = box.before + box.height + box.after + next.before +
          Math.min(next.height, widow);
        if (current.length && minimum > room()) flush("scene boundary");
      }
      commit(block, box);
      continue;
    }

    if (block.kind === "unwritten") {
      flush("section end");
      pages.push({
        blocks: [block],
        role: "text",
        fill: 1,
        breakReason: "section end",
      });
      continue;
    }

    if (block.kind === "illustration") {
      const box = boxFor(block);
      if (block.layout === "full" && !block.opening) {
        if (used > 0) flush("figure moved");
        pages.push({
          blocks: [block],
          role: "text",
          fill: Math.min(1, (box.before + box.height) / pageHeight),
          breakReason: "filled",
        });
        continue;
      }
      if (current.length > 0 && !fits(box)) flush("figure moved");
      if (current.length === 0 && box.before + box.height > pageHeight) {
        pages.push({
          blocks: [block],
          fallbackScroll: true,
          role: "text",
          fill: 1,
          breakReason: "figure moved",
        });
        continue;
      }
      commit(block, box);
      if (used >= pageHeight - 4) flush();
      continue;
    }

    if (block.kind === "heading") {
      if (!block.kicker && !block.title) continue;
      const box = boxFor(block);
      if (current.length > 0 && box.before + box.height + box.after + widow > room()) {
        keepWithNext();
      }
      commit(block);
      continue;
    }

    if (block.kind === "equipment") {
      if (spread && (block.gate || equipmentIllustration(block.sceneId))) {
        const lead = prepared[index - 1];
        placeFacingGroup(lead?.kind === "paragraph" ? [lead] : [], block, true);
        continue;
      }
      placeAtomic(block);
      const art = leaves && upcoming ? equipmentIllustration(block.sceneId) : undefined;
      if (art) {
        flush("figure moved");
        pushPicture(art.plateId, block.sceneId);
      }
      continue;
    }

    if (block.kind === "encounter") {
      const box = boxFor(block);
      if (current.length > 0 && !fits(box)) flush();
      commit(block, box);
      if (used >= pageHeight - 4) flush();
      continue;
    }

    if (block.kind === "encounterHeal") {
      placeAtomic(block);
      continue;
    }

    if (block.kind !== "paragraph") continue;

    if (spread && upcoming?.kind === "equipment" &&
        (upcoming.gate || equipmentIllustration(upcoming.sceneId))) continue;

    placeParagraph(block);
  }

  if (held.length) {
    for (const part of held) commit(part);
    held.length = 0;
  }
  flush();
  const last = pages.at(-1);
  if (
    spread &&
    pages.length % 2 === 1 &&
    last?.blocks.some(
      (block) => block.kind === "choices" && block.weight !== "micro",
    )
  ) {
    pages.push(makePlate());
  }
  const ready = pages.length ? pages : [{ blocks: [], fill: 0, breakReason: "filled" as const }];
  flagPages(ready);
  return ready;
}

/** Where the reader is when a phone leaf holds only a picture. One scene can have two of them. */
export function pictureCursor(plateId: string): string {
  return `picture:${plateId}`;
}

export function pageContainsCursor(
  page: Page,
  sceneId: string,
  blockId: string,
  word: number,
): boolean {
  if (page.role === "plate") {
    const picture = page.blocks[0];
    return picture?.sceneId === sceneId && blockId === pictureCursor(picture.id);
  }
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
    if (page?.role === "plate") continue;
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
