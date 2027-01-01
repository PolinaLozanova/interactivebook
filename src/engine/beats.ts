import { annotateStream, isChoicePrompt, type StreamBlock } from "./reading";
import type { Page, PageBlock } from "./pages";
import { joinWords, wordTokens } from "./words";

/**
 * The story on a phone goes by in beats: a picture and a few lines, one touch at a time. The words
 * stay exactly as they are written. Only where one screen ends and the next begins is decided here.
 */
export type Cue = readonly [start: string, picture: string];

const SENTENCE_END = /[.!?…]["«»“”')]*$/u;
/** More spoken lines than this on one screen stop being a conversation and become a page. */
const MAX_LINES = 6;
/** A lead this short stays over the answers it belongs to. */
const LEAD_CHARS = 170;
/** The space between two paragraphs, in lines. */
const GAP = 0.55;
/** Half-empty last lines and gaps take room too, so a screen is measured by its lines and not by its letters. */
const SLACK = 1.22;

type Paragraph = Extract<PageBlock, { kind: "paragraph" }>;

/** Sentences of one paragraph as word ranges. A dash after the mark keeps a spoken line together. */
function sentences(tokens: string[]): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  let start = 0;
  tokens.forEach((token, index) => {
    const next = tokens[index + 1];
    if (next !== undefined && (!SENTENCE_END.test(token) || /^[—–а-я]/u.test(next))) return;
    ranges.push([start, index + 1]);
    start = index + 1;
  });
  return ranges;
}

function size(tokens: string[], [from, to]: [number, number]): number {
  return joinWords(tokens.slice(from, to)).length;
}

/** Splits a long paragraph into parts of about the same length, never inside a sentence. */
function parts(text: string, room: number, cues: readonly Cue[]): Array<[number, number]> {
  const tokens = wordTokens(text);
  const units = sentences(tokens);
  const starts = (unit: [number, number]) =>
    cues.some(([start]) => joinWords(tokens.slice(unit[0], unit[1])).startsWith(start));
  const groups: Array<Array<[number, number]>> = [];
  for (const unit of units) {
    if (!groups.length || starts(unit)) groups.push([unit]);
    else groups.at(-1)!.push(unit);
  }
  return groups.flatMap((group) => {
    const whole: [number, number] = [group[0]![0], group.at(-1)![1]];
    const total = size(tokens, whole);
    if (total <= room) return [whole];
    const aim = total / Math.ceil(total / room);
    const out: Array<[number, number]> = [];
    for (const unit of group) {
      const last = out.at(-1);
      const joined: [number, number] | null = last ? [last[0], unit[1]] : null;
      const before = last ? size(tokens, last) : 0;
      if (joined && size(tokens, joined) <= room && before < aim * 0.8) out[out.length - 1] = joined;
      else out.push(unit);
    }
    return out;
  });
}

/** How many letters of room a paragraph takes, counting its last line as a whole one. */
function weight(text: string, line: number): number {
  return Math.ceil(text.length / line) * line;
}

/** Shares paragraphs that have the same picture among as few screens as they need, each about as full as the others. */
function share(run: Paragraph[], limit: number, line: number): Paragraph[][] {
  const weights = run.map((block) => weight(block.text, line));
  const taken = (from: number, to: number) => {
    let sum = 0;
    for (let at = from; at < to; at += 1) sum += weights[at]! + (at > from ? GAP * line : 0);
    return sum;
  };
  const fits = (from: number, to: number) =>
    to - from === 1 || (to - from <= MAX_LINES && taken(from, to) <= limit &&
      // The later parts of a long paragraph were cut because they need a screen of their own.
      !run.slice(from + 1, to).some((block) => (block.wordOffset ?? 0) > 0));
  // The fewest screens first; among those, the ones with the most even filling.
  type Way = { count: number; cost: number; from: number };
  const best: Way[] = [{ count: 0, cost: 0, from: 0 }];
  const least: number[] = [0];
  for (let to = 1; to <= run.length; to += 1) {
    least[to] = Math.min(...run.slice(0, to).map((_, from) => (fits(from, to) ? least[from]! + 1 : Infinity)));
  }
  const even = taken(0, run.length) / least[run.length]!;
  for (let to = 1; to <= run.length; to += 1) {
    let way: Way | null = null;
    for (let from = to - 1; from >= 0; from -= 1) {
      if (!fits(from, to)) continue;
      const before = best[from]!;
      const opens = to < run.length && run[to - 1]!.text.trimEnd().endsWith(":") ? even * even : 0;
      const next = { count: before.count + 1, cost: before.cost + (taken(from, to) - even) ** 2 + opens, from };
      if (!way || next.count < way.count || (next.count === way.count && next.cost < way.cost)) way = next;
    }
    best[to] = way!;
  }
  const pages: Paragraph[][] = [];
  for (let to = run.length; to > 0; to = best[to]!.from) pages.unshift(run.slice(best[to]!.from, to));
  return pages;
}

export function beatPages(
  stream: StreamBlock[],
  room: number,
  cuesFor: (sceneId: string) => readonly Cue[] = () => [],
  /** Letters on one line of this screen. */
  line = 36,
): Page[] {
  const pages: Page[] = [];
  const limit = Math.max(room * SLACK, line * 3);
  let run: Paragraph[] = [];

  const flush = () => {
    if (run.length) for (const blocks of share(run, limit, line)) pages.push({ blocks });
    run = [];
  };

  for (const block of annotateStream(stream)) {
    if (block.kind === "sceneDivider" || block.kind === "heading" || block.kind === "ornament") {
      flush();
      continue;
    }
    if (run.length && run.at(-1)!.sceneId !== block.sceneId) flush();
    if (block.kind !== "paragraph") {
      // The question, or a short last line before it, stands over the answers.
      const last = run.at(-1);
      const question = block.kind === "choices" && last &&
        (isChoicePrompt(last.text) || (run.length > 1 && last.text.length <= LEAD_CHARS && !last.wordOffset));
      if (question) run.pop();
      flush();
      pages.push({ blocks: question ? [last, block] : [block] });
      continue;
    }
    const cues = cuesFor(block.sceneId);
    const tokens = wordTokens(block.text);
    for (const [from, to] of parts(block.text, room, cues)) {
      const text = joinWords(tokens.slice(from, to));
      if (cues.some(([start]) => text.startsWith(start)) || isChoicePrompt(block.text)) flush();
      run.push({ ...block, text, wordOffset: from });
    }
  }
  flush();
  return pages;
}

/** The picture behind every beat. A scene without its own picture keeps the one before it. */
export function beatPictures(
  pages: readonly Page[],
  picturesFor: (sceneId: string) => { opening?: string; cues: readonly Cue[] },
  first: string,
): string[] {
  let scene = "";
  let shown = first;
  return pages.map((page) => {
    const sceneId = page.blocks[0]?.sceneId ?? scene;
    const { opening, cues } = picturesFor(sceneId);
    if (sceneId !== scene) {
      scene = sceneId;
      if (opening) shown = opening;
    }
    for (const block of page.blocks) {
      if (block.kind !== "paragraph") continue;
      const cue = cues.find(([start]) => block.text.startsWith(start));
      if (cue) shown = cue[1];
    }
    return shown;
  });
}

/** Letters that fit under the picture at this screen and letter size, kept short on purpose. */
export function beatRoom(width: number, height: number, letter: number): number {
  const perLine = beatLine(width, letter);
  const lines = Math.floor((height * 0.46) / (letter * 1.48));
  return Math.max(110, Math.min(360, Math.floor(perLine * lines * 0.86)));
}

/** Letters on one line of the story. */
export function beatLine(width: number, letter: number): number {
  return Math.max(16, Math.floor((width - 52) / (letter * 0.52)));
}
