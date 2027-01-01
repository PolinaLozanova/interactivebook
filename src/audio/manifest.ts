export const MUSIC_ID = "ambient" as const;
/** `night-ritual` and its continuation joined into one loop of a minute, and as loud as the other sounds. The two recordings: `docs/audio_originals`. */
const MUSIC_SOURCE = "/audio/book-theme.ogg";

export const EFFECT_IDS = [
  "choiceClick",
  "choiceLocked",
  "pageTurn",
  "diceRoll",
  "hit",
  "itemPick",
  "choose",
  "diceLand",
  "hurt",
  "parry",
  "heal",
  "coverCrack",
  "coverBreak",
  "coverWater",
  "episode",
  "lastBlow",
] as const;

export type MusicId = typeof MUSIC_ID;
export type EffectId = (typeof EFFECT_IDS)[number];
/** Long quiet loops of the place that is being read. Which painting has which: `src/content/places.ts`. */
export const PLACE_IDS = ["rain", "river", "forest", "night", "fire", "cellar", "storm"] as const;
export type PlaceId = (typeof PLACE_IDS)[number];
/** Heard on the cover. */
export const COVER_PLACE: PlaceId = "storm";
export type SoundId = MusicId | EffectId | PlaceId;

/** Designed mix. A master volume of 1 plays music and effects at these levels. */
export const MUSIC_GAIN = 0.7;
export const EFFECT_GAIN = 0.6;
export const FADE_MS = 800;
/** About as loud as the music, no more. A master effect volume of 1 plays the places at this level. */
export const PLACE_GAIN = 0.3;
/** The storm of the cover stays under the music. */
export const PLACE_MIX: Partial<Record<PlaceId, number>> = { storm: 0.6 };
/** One place melts into the next as slowly as the paintings do. */
export const PLACE_FADE_MS = 1800;
export const EFFECT_GAP_MS = 80;
export const PITCH_SPAN = 0.04;

/** Heard on every page, so it stays under the taps on buttons. */
export const EFFECT_MIX: Partial<Record<EffectId, number>> = { pageTurn: 0.6, coverWater: 0.7 };

const FILES: Record<SoundId, string> = {
  ambient: "ambient",
  choiceClick: "ui-tap",
  choiceLocked: "ui-tap",
  pageTurn: "ui-tap",
  diceRoll: "dice-throw",
  hit: "fight-strike",
  itemPick: "ui-tap",
  choose: "ui-choose",
  diceLand: "dice-land",
  hurt: "fight-hurt",
  parry: "fight-parry",
  heal: "fight-heal",
  rain: "place-rain",
  river: "place-river",
  forest: "place-forest",
  night: "place-night",
  fire: "place-fire",
  cellar: "place-cellar",
  storm: "place-storm",
  coverCrack: "cover-crack",
  coverBreak: "cover-break",
  coverWater: "cover-water",
  episode: "episode",
  lastBlow: "fight-last",
};

/** Use the selected score first, with the original format fallbacks. */
export function soundSources(id: SoundId): string[] {
  const file = FILES[id];
  const sources = [`/audio/${file}.ogg`, `/audio/${file}.m4a`, `/audio/${file}.mp3`];
  return id === MUSIC_ID ? [MUSIC_SOURCE, ...sources] : sources;
}
