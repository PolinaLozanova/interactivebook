import type { Cue } from "@/engine/beats";
import { applyCast } from "./cast";
import { FILM_SCENES } from "./filmScenes";
import { callEdran } from "./kilnsGuard";

/** Pictures of the phone version, painted upright and without letters. Files: public/images/film. */
const FILM = "/images/film/";

/** Letters of the phone story: the saved three sizes, each one step smaller than on the desk. */
export function filmScale(fontScale: number): number {
  return fontScale <= 90 ? 0.8 : fontScale > 100 ? 1 : 0.9;
}

export const FIRST_PICTURE = "s1-pro-yard";

export function pictureSrc(name: string): string {
  return `${FILM}${name}.webp`;
}

/** A scene without pictures of its own keeps the last one before it. */
export function scenePictures(sceneId: string): { opening?: string; cues: readonly Cue[] } {
  const scene = Object.hasOwn(FILM_SCENES, sceneId) ? FILM_SCENES[sceneId] : undefined;
  const cues: Cue[] = (scene?.cues ?? []).map(([start, name]) => [start.includes("{") ? applyCast(start) : start, name]);
  // The same paragraph once Kalian knows the name of the man with the gloves.
  const named = cues.flatMap(([start, name]): Cue[] => {
    const called = applyCast(callEdran(start));
    return called === start || called === applyCast("Едран") ? [] : [[called, name]];
  });
  return { opening: scene?.opening, cues: [...cues, ...named] };
}

export { FILM_SCENES };

/** What someone tells of or remembers, not what stands before Kalian now. These are shown without colour. */
const MEMORY_PICTURES: ReadonlySet<string> = new Set([
  // The messenger: the night at the outpost.
  "prologue-orven-gate", "s1-pro-mill-past", "s1-pro-night-fight", "s1-pro-stairs",
  "s1-pro-under-bridge", "s1-pro-drain-out", "s1-pro-carts-past",
  // Deren: the carts at the hut.
  "s1-a1-carts", "s1-a1-gloves", "s1-a2s-brenor",
  // Alden: how Orven opened the gate.
  "s3-past-gate", "s3-past-yard", "s3-past-rope", "s3-past-visit",
  // Kalian himself: the voice behind the door, the ring at the latch.
  "pro-child", "s8-rite-crack",
]);

export function isMemory(name: string): boolean {
  return MEMORY_PICTURES.has(name);
}

/** Kalian's deaths and the moment when the sun is gone: the painting goes out before the next one lights up. */
const DARK_SCENES: ReadonlySet<string> = new Set(["land_death", "bank_death", "cell_death", "edrian_death", "vael_death", "finale_stance"]);

export function turnsDark(sceneId: string | undefined): boolean {
  return sceneId !== undefined && DARK_SCENES.has(sceneId);
}

export const HERO_PICTURE = "s8-duel-hero";

/** Who stands across in a fight. The second guard of the hut is the one with the crossbow. */
export function foePicture(encounter: { id: string; bossKind?: string }, id: "g1" | "g2"): string {
  if (encounter.id === "edrian") return "s8-duel-edran-night";
  if (encounter.id === "rite_edrian") return "s8-duel-edran-free";
  if (encounter.id === "vael") return encounter.bossKind === "vael_spirit" ? "s8-duel-vael-young" : "s8-duel-vael-old";
  if (encounter.id === "prologue_spar") return "duel-recruit";
  if (encounter.id === "prologue_apron_fight") return "duel-apron";
  if (encounter.id === "kilns_guard_fight") return "duel-ivor";
  if (encounter.id === "boat_found_fight") return "duel-steersman";
  if (encounter.id === "c1a" || encounter.id === "c1c") return id === "g1" ? "duel-searcher" : "duel-searcher-second";
  return id === "g1" ? "duel-guard-lantern" : "duel-guard-crossbow";
}

/** Everything that can be carried, painted alike on a dark ground. */
export function itemPicture(id: string): string {
  return `${FILM}item-${id}.webp`;
}

/** Close-ups in which the mark from the fall at the gate can be seen. */
const CLASP_PICTURES: ReadonlySet<string> = new Set(["prologue-clasp", "s1-pro-plan", "s1-pro-plan-bare"]);

export function pictureAfterFall(name: string, flags: readonly string[]): string {
  return CLASP_PICTURES.has(name) && flags.includes("clasp_scratched") ? `${name}-scratched` : name;
}
