import type { EffectId, MusicId, PlaceId } from "./manifest";

export type AudioSettings = {
  musicEnabled: boolean;
  effectsEnabled: boolean;
  /** Music level, 0–1. */
  musicVolume: number;
  /** Effect level, 0–1. Independent of the music. */
  effectsVolume: number;
  hintDismissed: boolean;
};

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

/** The browser backend. Tests pass a fake. Missing audio must not throw. */
export interface AudioBackend {
  resume(): void;
  /** Whether sound may start without waiting for a touch, as in the app. */
  mayPlay(): Promise<boolean>;
  /** Reads the files ahead, so that they come with the picture and not after it. */
  prepare(ids: readonly EffectId[]): void;
  playEffect(id: EffectId, gain: number, rate: number): void;
  startMusic(id: MusicId, gain: number, fadeMs: number): void;
  stopMusic(fadeMs: number): void;
  pauseMusic(fadeMs: number): void;
  resumeMusic(gain: number, fadeMs: number): void;
  setMusicGain(gain: number): void;
  /** The music steps back for a moment and comes again by itself. */
  dipMusic(gain: number, holdMs: number): void;
  /** The sound of the place under everything else; null lets it die away. */
  setPlace(id: PlaceId | null, gain: number, fadeMs: number): void;
  /** The app has left the screen: silence at once, whatever is still fading or loading. */
  sleep(): void;
  wake(): void;
}
