import { useSyncExternalStore } from "react";
import { ARRIVALS, WORLD_IDS, type WorldId } from "@/content/world";
import type { Page } from "./pages";

/** What the map has shown: in this reading, and in all readings on this phone. */
export type Atlas = { now: readonly WorldId[]; ever: readonly WorldId[] };

const KEY = "book_map";

function isPlace(value: unknown): value is WorldId {
  return typeof value === "string" && (WORLD_IDS as readonly string[]).includes(value);
}

function readEver(): WorldId[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isPlace) : [];
  } catch {
    return [];
  }
}

let atlas: Atlas = { now: [], ever: readEver() };
const listeners = new Set<() => void>();

/** The place that comes into sight on this beat, if there is one. */
export function arrivalOn(page: Page | undefined, before: Page | undefined): WorldId | null {
  const first = page?.blocks[0];
  if (!first) return null;
  for (const [start, place] of ARRIVALS[first.sceneId] ?? []) {
    if (start === "" ? before?.blocks[0]?.sceneId !== first.sceneId
      : page.blocks.some((block) => block.kind === "paragraph" && block.text.startsWith(start))) return place;
  }
  return null;
}

/** Every place up to and with this beat, in the order they were reached. */
export function placesUpTo(pages: readonly Page[], index: number): WorldId[] {
  const seen: WorldId[] = [];
  for (let at = 0; at <= index && at < pages.length; at += 1) {
    const place = arrivalOn(pages[at], pages[at - 1]);
    if (place && !seen.includes(place)) seen.push(place);
  }
  return seen;
}

/** The places of a finished reading, in order. The last page may open without the reading before it. */
export function placesOfScenes(sceneIds: readonly string[]): WorldId[] {
  return [...new Set(sceneIds.flatMap((id) => (ARRIVALS[id] ?? []).map(([, place]) => place)))];
}

export function rememberPlaces(now: readonly WorldId[]): void {
  const ever = [...atlas.ever, ...now.filter((id) => !atlas.ever.includes(id))];
  if (now.join() === atlas.now.join() && ever.length === atlas.ever.length) return;
  atlas = { now: [...now], ever };
  try {
    localStorage.setItem(KEY, JSON.stringify(ever));
  } catch {
    /* The map forgets then; the story does not depend on it. */
  }
  for (const listener of listeners) listener();
}

export function useAtlas(): Atlas {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => atlas,
    () => atlas,
  );
}
