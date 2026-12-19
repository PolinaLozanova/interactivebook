import { isBookEnding } from "./reading";
import type { GameState } from "./types";

export const ENDING_ARCHIVE_KEY = "book_endings_v1";

// Archive the major outcomes, not every combination of companions and clues.
export const ENDINGS = {
  mortal: { title: "Смъртен до края", note: "Предводителят пада като човек, преди да овладее силата." },
  spirit: { title: "Угасналата сила", note: "С падането на предводителя угасва и силата, която е успял да вземе." },
  spared: { title: "Оставен жив", note: "Оставяш предводителя жив и напускаш двора." },
  retreat: { title: "Цената на оцеляването", note: "Измъкваш се жив от кръга, но силата остава у предводителя." },
  defeat: { title: "Недовършен път", note: "Пътят ти прекъсва, преди да успееш да се завърнеш." },
} as const;

export type EndingId = keyof typeof ENDINGS;

export function endingForState(state: GameState): EndingId | null {
  if (!isBookEnding(state)) return null;
  if (state.sceneId !== "finale_end") return "defeat";
  if (state.flags.includes("vael_killed")) {
    return state.flags.includes("vael_human") ? "mortal" : "spirit";
  }
  if (state.flags.includes("vael_spared")) return "spared";
  if (state.flags.includes("spirit_kept")) return "retreat";
  return null;
}

function isEndingId(value: unknown): value is EndingId {
  return typeof value === "string" && Object.hasOwn(ENDINGS, value);
}

export function loadEndingArchive(): EndingId[] {
  try {
    const raw = window.localStorage.getItem(ENDING_ARCHIVE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? [...new Set(parsed.filter(isEndingId))] : [];
  } catch {
    return [];
  }
}

/** Called only when the reader opens the existing results screen. */
export function rememberEnding(state: GameState, previous: readonly EndingId[]): EndingId[] {
  const ending = endingForState(state);
  if (!ending) return [...previous];
  const next = [...new Set([...previous, ...loadEndingArchive(), ending])];
  try {
    window.localStorage.setItem(ENDING_ARCHIVE_KEY, JSON.stringify(next));
  } catch {
    // Keep discoveries in memory for this session if storage is unavailable.
  }
  return next;
}
