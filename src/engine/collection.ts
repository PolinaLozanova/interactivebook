import { GALLERY_SIZE, galleryName } from "@/content/gallery";
import { MET_KEYS } from "@/content/cast";
import { ENDINGS, endingForState } from "./endingArchive";
import type { GameState } from "./types";

/** What the reader has gathered over all readings. It is kept apart from the reading and outlives it. */
export type Collection = {
  pictures: string[];
  earned: string[];
  /** Earned in this reading and not yet shown on the last page. */
  fresh: string[];
  roads: string[];
  deaths: string[];
  endings: string[];
};

export const COLLECTION_KEY = "book_collection_v1";

type Look = {
  went: (...scenes: string[]) => boolean;
  has: (flag: string) => boolean;
  chose: (choice: string) => boolean;
  won: boolean;
  met: readonly string[];
  all: Collection;
};

const RETREATS = ["edrian_left", "rite_left"];

/** In the order in which they stand in the gallery. A sealed one shows neither its name nor its reason. */
export const ACHIEVEMENTS: readonly { id: string; title: string; note: string; done: (look: Look) => boolean }[] = [
  { id: "whole", title: "Здрава ръка", note: "Закопчалката стигна до {brenor} без нова драскотина.", done: (l) => !l.has("clasp_scratched") && claspReturned(l) },
  { id: "dropped", title: "Камъкът си тежи на мястото, закопчалката не", note: "Изпусна закопчалката при портата.", done: (l) => l.has("clasp_scratched") },
  { id: "ford", title: "Хубав кон, лош човек", note: "Някой те удари изотзад при брода.", done: (l) => l.went("a3b_kilns") },
  { id: "guest", title: "Гост на въглищарите", note: "Събуди се заключен при пещите.", done: (l) => l.went("a3b_kilns", "b1a_cell", "b2b_cell", "c2c_cell") },
  { id: "silent", title: "Гроб съм", note: "Мълча при разпита.", done: (l) => l.has("stayed_silent") },
  { id: "deren", title: "Още един на коня", note: "Измъкна {deren} от работилницата.", done: (l) => l.has("deren_with") },
  { id: "freed", title: "Преди да е станало късно", note: "Освободи {brenor} още по пътя.", done: (l) => l.has("brenor_freed") },
  { id: "bag", title: "Кой рови в чужда торба", note: "Хванаха те на лодката.", done: (l) => l.went("boat_captive") },
  { id: "jump", title: "Мокри до кости", note: "Скочи във водата заедно със сержанта.", done: (l) => l.chose("ambush_jump") },
  { id: "fire", title: "Кой остави огъня", note: "Подпали лодката.", done: (l) => l.has("canvas_burned") },
  { id: "ring", title: "Намерено и върнато", note: "Каза къде си намерил халката.", done: (l) => l.chose("path_ring_show") },
  { id: "ledge", title: "Пряк път", note: "Слезе по ръба. Ръбът слезе с теб.", done: (l) => l.went("path_fall") },
  { id: "retreat", title: "Който бяга, той разказва", note: "Отстъпи от битка и оцеля.", done: (l) => l.went(...RETREATS) || l.has("spirit_kept") },
  { id: "stand", title: "Нито крачка назад", note: "Победи докрай, без да отстъпиш нито веднъж.", done: (l) => l.won && l.has("vael_killed") && !l.went(...RETREATS) },
  { id: "spared", title: "Стига толкова кръв", note: "Остави {vael} жив.", done: (l) => l.has("vael_spared") },
  { id: "blood", title: "Първа кръв", note: "Първата ти смърт. Няма да е последната.", done: (l) => l.all.deaths.length > 0 },
  { id: "cat", title: "Котка", note: "Умря по три различни начина.", done: (l) => l.all.deaths.length >= 3 },
  { id: "table", title: "Всички на масата", note: "Срещна всичките в един прочит.", done: (l) => MET_KEYS.every((key) => l.met.includes(key)) },
  { id: "roads", title: "Краката ме болят", note: "Мина по всички пътища.", done: (l) => l.all.roads.length >= 3 },
  { id: "ends", title: "Ами ако…", note: "Видя всички възможни краища.", done: (l) => l.all.endings.length >= Object.keys(ENDINGS).length },
];

function claspReturned({ went, has }: Look): boolean {
  if (went("brenor_talk", "brenor_cell")) return true;
  return went("finale_end") && has("brenor_inside") && (has("seal_delayed") || has("edran_cut")) &&
    !has("brenor_freed") && !has("brenor_refused") && !has("rite_open");
}

const EMPTY: Collection = { pictures: [], earned: [], fresh: [], roads: [], deaths: [], endings: [] };
let kept: Collection | null = null;

export function collection(): Collection {
  if (kept) return kept;
  const next = { ...EMPTY };
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(COLLECTION_KEY) ?? "{}");
    if (parsed && typeof parsed === "object") {
      for (const key of Object.keys(EMPTY) as (keyof Collection)[]) {
        const list = (parsed as Record<string, unknown>)[key];
        if (Array.isArray(list)) next[key] = [...new Set(list.filter((item): item is string => typeof item === "string"))];
      }
    }
  } catch {
    // Nothing kept, or nothing readable: the collection starts anew.
  }
  return (kept = next);
}

function keep(next: Collection): void {
  kept = next;
  try {
    window.localStorage.setItem(COLLECTION_KEY, JSON.stringify(next));
  } catch {
    // Without storage it lasts until the book is closed.
  }
}

/** For tests, and for a storage that was changed from outside. */
export function forgetCollection(): void {
  kept = null;
}

const more = (list: readonly string[], items: readonly string[]) => [...new Set([...list, ...items])];

export function collectPictures(names: readonly string[]): void {
  const now = collection();
  const pictures = more(now.pictures, names.map(galleryName).filter((name): name is string => name !== null));
  if (pictures.length !== now.pictures.length) keep({ ...now, pictures });
}

/** `state` holds only what has been read; `ended` is true on the last page. Says whether something new was earned. */
export function collectDeeds(state: GameState, ended = false, endings: readonly string[] = []): boolean {
  const before = collection();
  const road = state.decisions.find((entry) => entry.sceneId === "prologue_equipment")?.choiceId;
  const farEnough = state.visited.some((id) => ["kilns", "a3b_kilns", "b1a_cell", "b2b_cell", "c2c_cell"].includes(id));
  const ending = ended ? endingForState(state) : null;
  const all: Collection = {
    ...before,
    roads: more(before.roads, road && farEnough ? [road] : []),
    deaths: more(before.deaths, ending === "defeat" ? [state.sceneId] : []),
    endings: more(before.endings, [...endings, ...(ending ? [ending] : [])]),
  };
  const look: Look = {
    went: (...scenes) => scenes.some((id) => state.visited.includes(id)),
    has: (flag) => state.flags.includes(flag),
    chose: (choice) => state.decisions.some((entry) => entry.choiceId === choice),
    won: ended && state.sceneId === "finale_end",
    met: state.met,
    all,
  };
  const now = ACHIEVEMENTS.filter(({ id, done }) => !before.earned.includes(id) && done(look)).map(({ id }) => id);
  const next = { ...all, earned: more(before.earned, now), fresh: more(before.fresh, now) };
  if (JSON.stringify(next) !== JSON.stringify(before)) keep(next);
  return now.length > 0;
}

/** A new reading begins: what the last one brought has been seen. */
export function settleDeeds(): void {
  const now = collection();
  if (now.fresh.length) keep({ ...now, fresh: [] });
}

export { GALLERY_SIZE };
