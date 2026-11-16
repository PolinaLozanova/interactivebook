export const MUSIC_ID = "ambient" as const;

export const EFFECT_IDS = [
  "choiceClick",
  "choiceLocked",
  "pageTurn",
  "diceRoll",
  "hit",
  "itemPick",
] as const;

export type MusicId = typeof MUSIC_ID;
export type EffectId = (typeof EFFECT_IDS)[number];
export type SoundId = MusicId | EffectId;

/** Designed mix. A master volume of 1 plays music and effects at these levels. */
export const MUSIC_GAIN = 0.35;
export const EFFECT_GAIN = 0.6;
export const FADE_MS = 800;
export const EFFECT_GAP_MS = 80;
export const PITCH_SPAN = 0.04;

const FILES: Record<SoundId, string> = {
  ambient: "ambient",
  choiceClick: "button-click",
  choiceLocked: "button-click",
  pageTurn: "button-click",
  diceRoll: "dice-roll",
  hit: "hit-player",
  itemPick: "button-click",
};

/** OGG first, then AAC and MP3. The player uses whichever decodes. */
export function soundSources(id: SoundId): string[] {
  const file = FILES[id];
  return [`/audio/${file}.ogg`, `/audio/${file}.m4a`, `/audio/${file}.mp3`];
}
