export const CAST_KEYS = [
  "kalian",
  "brenor",
  "varden",
  "ilina",
  "deren",
  "alden",
  "orven",
  "sevar",
  "malek",
  "edran",
  "vael",
] as const;

export type CastKey = (typeof CAST_KEYS)[number];
export type CastKind = "man" | "woman" | "place";

export const CAST: Record<CastKey, { original: string; kind: CastKind }> = {
  kalian: { original: "Калиан", kind: "man" },
  brenor: { original: "Бренор", kind: "man" },
  varden: { original: "Варден", kind: "place" },
  ilina: { original: "Илина", kind: "woman" },
  deren: { original: "Дерен", kind: "man" },
  alden: { original: "Алден", kind: "man" },
  orven: { original: "Орвен", kind: "man" },
  sevar: { original: "Севар", kind: "man" },
  malek: { original: "Малек", kind: "man" },
  edran: { original: "Едран", kind: "man" },
  vael: { original: "Ваел", kind: "man" },
};

/** People the finale counts. The hero and the place stay out of the tally. */
export const MET_KEYS: CastKey[] = CAST_KEYS.filter(
  (key) => key !== "kalian" && CAST[key].kind !== "place",
);

export const MALE_NAME_EXCEPTIONS = [
  "Никола",
  "Сава",
  "Илия",
  "Кузма",
  "Лука",
  "Тома",
];

export const PLACE_COMMON_NOUNS = [
  "вкъщи",
  "у дома",
  "дома",
  "къщи",
  "леглото",
  "работа",
];

export const NAME_MAX = 24;

export const CAST_STORAGE_KEY = "book_cast";
export const MET_STORAGE_KEY = "book_met";
export const STATS_STORAGE_KEY = "book_stats";

const NAME_INPUT = /^[\p{L}\s'’\-]*$/u;

let overrides: Partial<Record<CastKey, string>> = readCast();
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson(key: string): unknown {
  try {
    const raw = storage()?.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    storage()?.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or a full disk */
  }
}

function isCastKey(value: string): value is CastKey {
  return (CAST_KEYS as readonly string[]).includes(value);
}

function readCast(): Partial<Record<CastKey, string>> {
  const parsed = readJson(CAST_STORAGE_KEY);
  if (!parsed || typeof parsed !== "object") return {};
  const next: Partial<Record<CastKey, string>> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (!isCastKey(key) || typeof value !== "string") continue;
    const trimmed = value.trim();
    if (trimmed) next[key] = trimmed;
  }
  return next;
}

export function hasCastRecord(): boolean {
  try {
    return storage()?.getItem(CAST_STORAGE_KEY) != null;
  } catch {
    return false;
  }
}

export function subscribeCast(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function castRevision(): number {
  return revision;
}

let revision = 0;

function publish(): void {
  revision += 1;
  for (const listener of listeners) listener();
}

export function name(key: CastKey): string {
  const custom = overrides[key]?.trim();
  return custom || CAST[key].original;
}

export function castOverrides(): Partial<Record<CastKey, string>> {
  return { ...overrides };
}

export function setCast(next: Partial<Record<CastKey, string>>): void {
  const stored: Partial<Record<CastKey, string>> = {};
  for (const key of CAST_KEYS) {
    const value = next[key]?.trim();
    if (value) stored[key] = value;
  }
  overrides = stored;
  writeJson(CAST_STORAGE_KEY, stored);
  publish();
}

export function clearCastToOriginals(): void {
  setCast({});
}

export function normalizePerson(raw: string): string {
  const collapsed = raw.trim().replace(/\s+/g, " ");
  if (!collapsed) return "";
  const lower = collapsed.toLocaleLowerCase("bg");
  return lower.replace(
    /(^|[\s\-])(\p{L})/gu,
    (_all, sep: string, letter: string) => sep + letter.toLocaleUpperCase("bg"),
  );
}

export function normalizePlace(raw: string): string {
  const collapsed = raw.trim().replace(/\s+/g, " ");
  if (!collapsed) return "";
  const chars = [...collapsed];
  const first = chars[0] ?? "";
  return first.toLocaleUpperCase("bg") + chars.slice(1).join("");
}

export function normalizeCastName(key: CastKey, raw: string): string {
  return CAST[key].kind === "place" ? normalizePlace(raw) : normalizePerson(raw);
}

export function acceptNameInput(value: string): boolean {
  return [...value].length <= NAME_MAX && NAME_INPUT.test(value);
}

export function prepositionFor(label: string): "в" | "във" {
  const first = [...label.trim()][0]?.toLocaleLowerCase("bg") ?? "";
  return first === "в" || first === "ф" ? "във" : "в";
}

export function inPlace(key: CastKey = "varden"): "в" | "във" {
  return prepositionFor(name(key));
}

function matchCase(sample: string, word: string): string {
  const first = [...sample][0] ?? "";
  if (!first || first === first.toLocaleLowerCase("bg")) return word;
  const chars = [...word];
  return (chars[0] ?? "").toLocaleUpperCase("bg") + chars.slice(1).join("");
}

export function soundsFeminine(value: string): boolean {
  const normalized = normalizePerson(value);
  if (!normalized) return false;
  const last = [...normalized].at(-1)?.toLocaleLowerCase("bg");
  if (last !== "а" && last !== "я") return false;
  const tail = normalized.split(" ").at(-1) ?? normalized;
  return !MALE_NAME_EXCEPTIONS.includes(normalized) && !MALE_NAME_EXCEPTIONS.includes(tail);
}

export function isCommonPlace(value: string): boolean {
  const normalized = normalizePlace(value).toLocaleLowerCase("bg");
  return PLACE_COMMON_NOUNS.includes(normalized);
}

export function unmetLine(key: CastKey): string {
  const called = name(key);
  if (key === "ilina") {
    return `Не срещна ${called}. Кошницата ѝ още чака някой да я носи.`;
  }
  if (key === "sevar") {
    return `Не срещна ${called}. В сметките му липсва един ред. Може би твоят.`;
  }
  if (key === "deren") {
    return `Не срещна ${called}. Някъде едно колело още скърца.`;
  }
  if (key === "alden") {
    return `Не срещна ${called}. И той се чуди къде се губиш.`;
  }
  if (key === "malek") {
    return `Не срещна ${called}. Не бързай да съжаляваш.`;
  }
  return `Не срещна ${called}. Може би друг път историята ще ви събере.`;
}

/** After a grave ending: the same invitation to play again, without the jokes. */
export function quietMissedLine(keys: readonly CastKey[]): string {
  const names = keys.map(name);
  const last = names.at(-1) ?? "";
  if (names.length < 2) return `Така и не срещна ${last}. По друг път можеше да се срещнете.`;
  return `Така и не срещна ${names.slice(0, -1).join(", ")} и ${last}. По друг път можеше да се срещнете.`;
}

export type BookResults = {
  metCount: number;
  metKeys: CastKey[];
  endingId: string;
  completions: number;
};

export function loadMet(): CastKey[] {
  const parsed = readJson(MET_STORAGE_KEY);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((item): item is CastKey => typeof item === "string" && isCastKey(item));
}

export function rememberMet(keys: readonly string[]): void {
  const next = new Set(loadMet());
  for (const key of keys) {
    if (isCastKey(key)) next.add(key);
  }
  writeJson(MET_STORAGE_KEY, [...next]);
}

export function loadStats(): { completions: number } {
  const parsed = readJson(STATS_STORAGE_KEY);
  const completions =
    parsed &&
    typeof parsed === "object" &&
    "completions" in parsed &&
    typeof parsed.completions === "number" &&
    Number.isFinite(parsed.completions)
      ? Math.max(0, Math.floor(parsed.completions))
      : 0;
  return { completions };
}

export function bumpCompletions(): number {
  const next = loadStats().completions + 1;
  writeJson(STATS_STORAGE_KEY, { completions: next });
  return next;
}

export function getResults(met: readonly string[], endingId: string): BookResults {
  const metKeys = MET_KEYS.filter((key) => met.includes(key));
  return {
    metCount: metKeys.length,
    metKeys,
    endingId,
    completions: loadStats().completions,
  };
}

const NAME_PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}_])(${CAST_KEYS.map((key) => CAST[key].original).join("|")})(?![\\p{L}\\p{N}_])`,
  "gu",
);

const PREP_PATTERN = /(?<![\p{L}\p{N}_])(?:във|в)\s+Варден(?![\p{L}\p{N}_])/giu;
const MARKER_PATTERN = /\{(v_)?([a-z_]+)\}/g;

/**
 * Replaces whole-word originals and {key} / {v_key} markers.
 * Run once on source prose: a second pass would rename a name that
 * happens to match someone else's original.
 */
export function applyCast(text: string): string {
  if (!text) return text;
  let next = text;
  const tokens: string[] = [];
  const hold = (spec: string) => {
    const mark = `\u0002${tokens.length}\u0002`;
    tokens.push(spec);
    return mark;
  };
  PREP_PATTERN.lastIndex = 0;
  next = next.replace(PREP_PATTERN, (full) => {
    if (!overrides.varden) return full;
    const first = [...full][0] ?? "";
    const upper = first !== first.toLocaleLowerCase("bg");
    return hold(`prep:${upper ? "1" : "0"}`);
  });
  MARKER_PATTERN.lastIndex = 0;
  next = next.replace(
    MARKER_PATTERN,
    (full, place: string | undefined, raw: string, offset: number, whole: string) => {
      if (!isCastKey(raw)) return full;
      if (!place) return hold(`name:${raw}`);
      const before = whole.slice(0, offset);
      const atStart = !before.trim() || /[.!?…]\s*$/u.test(before);
      return hold(atStart ? `Place:${raw}` : `place:${raw}`);
    },
  );
  NAME_PATTERN.lastIndex = 0;
  next = next.replace(NAME_PATTERN, (found) => {
    const key = CAST_KEYS.find((item) => CAST[item].original === found);
    return key ? hold(`name:${key}`) : found;
  });
  next = next.replace(/\u0002(\d+)\u0002/g, (_mark, index: string) => {
    const spec = tokens[Number(index)] ?? "";
    if (spec.startsWith("name:")) return name(spec.slice(5) as CastKey);
    if (spec.startsWith("place:")) return inPlace(spec.slice(6) as CastKey);
    if (spec.startsWith("Place:")) {
      return matchCase("В", inPlace(spec.slice(6) as CastKey));
    }
    const prep = inPlace("varden");
    const shown = spec.endsWith("1") ? matchCase("В", prep) : prep;
    return `${shown} ${name("varden")}`;
  });
  return next;
}
