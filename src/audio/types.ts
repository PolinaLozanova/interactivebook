import type { EffectId, MusicId } from "./manifest";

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
  playEffect(id: EffectId, gain: number, rate: number): void;
  startMusic(id: MusicId, gain: number, fadeMs: number): void;
  stopMusic(fadeMs: number): void;
  pauseMusic(fadeMs: number): void;
  resumeMusic(gain: number, fadeMs: number): void;
  setMusicGain(gain: number): void;
}
