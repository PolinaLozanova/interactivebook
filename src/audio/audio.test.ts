import { beforeEach, describe, expect, it } from "vitest";
import { FADE_MS, MUSIC_GAIN, EFFECT_GAIN } from "./manifest";
import { AudioManager, AUDIO_STORAGE_KEY, DEFAULT_SETTINGS } from "./manager";
import type { AudioBackend } from "./types";
import type { EffectId, MusicId } from "./manifest";

class MemoryStorage {
  readonly data = new Map<string, string>();
  getItem(key: string) {
    return this.data.has(key) ? this.data.get(key)! : null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

class FakeBackend implements AudioBackend {
  resumes = 0;
  effects: Array<{ id: EffectId; gain: number; rate: number }> = [];
  starts: Array<{ id: MusicId; gain: number; fadeMs: number }> = [];
  stops: number[] = [];
  pauses: number[] = [];
  resumesMusic: Array<{ gain: number; fadeMs: number }> = [];
  gains: number[] = [];

  resume() {
    this.resumes += 1;
  }
  playEffect(id: EffectId, gain: number, rate: number) {
    this.effects.push({ id, gain, rate });
  }
  startMusic(id: MusicId, gain: number, fadeMs: number) {
    this.starts.push({ id, gain, fadeMs });
  }
  stopMusic(fadeMs: number) {
    this.stops.push(fadeMs);
  }
  pauseMusic(fadeMs: number) {
    this.pauses.push(fadeMs);
  }
  resumeMusic(gain: number, fadeMs: number) {
    this.resumesMusic.push({ gain, fadeMs });
  }
  setMusicGain(gain: number) {
    this.gains.push(gain);
  }
}

function setup(storage: MemoryStorage | { getItem(): string | null; setItem(): void } = new MemoryStorage()) {
  const backend = new FakeBackend();
  let clock = 0;
  let roll = 0;
  const audio = new AudioManager(
    backend,
    storage,
    () => clock,
    () => roll,
  );
  return {
    audio,
    backend,
    storage,
    at(time: number) {
      clock = time;
    },
    roll(value: number) {
      roll = value;
    },
  };
}

describe("AudioManager", () => {
  let box: ReturnType<typeof setup>;

  beforeEach(() => {
    box = setup();
  });

  it("stays quiet in the icon until a gesture, even when music was saved on", () => {
    const seen: boolean[] = [];
    box.audio.setMusicEnabled(true);
    box.audio.subscribe(() => seen.push(box.audio.isAudible()));
    expect(box.audio.isAudible()).toBe(false);
    box.audio.unlock();
    expect(box.audio.isAudible()).toBe(true);
    expect(seen).toEqual([true]);
  });

  it("stays silent until a gesture, even when music was saved on", () => {
    box.audio.setMusicEnabled(true);
    box.audio.setEffectsEnabled(true);
    expect(box.backend.starts).toEqual([]);
    expect(box.backend.resumes).toBe(0);
    box.audio.playEffect("choiceClick");
    expect(box.backend.effects).toEqual([]);

    box.audio.unlock();
    expect(box.backend.resumes).toBe(1);
    expect(box.backend.starts).toEqual([
      { id: "ambient", gain: MUSIC_GAIN, fadeMs: FADE_MS },
    ]);
    box.audio.playEffect("pageTurn");
    expect(box.backend.effects).toHaveLength(1);
  });

  it("starts with effects on and music off every load and remembers only the volumes", () => {
    expect(box.audio.getSettings()).toEqual(DEFAULT_SETTINGS);
    box.audio.setMusicEnabled(true);
    box.audio.setEffectsEnabled(false);
    box.audio.setMusicVolume(0.4);
    box.audio.setEffectsVolume(0.7);
    const again = new AudioManager(new FakeBackend(), box.storage as MemoryStorage);
    expect(again.getSettings()).toMatchObject({
      musicEnabled: false,
      effectsEnabled: true,
      musicVolume: 0.4,
      effectsVolume: 0.7,
      hintDismissed: true,
    });
    expect(box.storage.getItem(AUDIO_STORAGE_KEY)).toContain("\"musicVolume\":0.4");
    expect(box.storage.getItem(AUDIO_STORAGE_KEY)).toContain("\"effectsVolume\":0.7");
  });

  it("clamps the music and effect volumes apart from each other", () => {
    box.audio.setMusicVolume(2);
    expect(box.audio.getSettings().musicVolume).toBe(1);
    box.audio.setMusicVolume(-0.2);
    expect(box.audio.getSettings().musicVolume).toBe(0);
    box.audio.setMusicVolume(Number.NaN);
    expect(box.audio.getSettings().musicVolume).toBe(0);
    box.audio.setEffectsVolume(3);
    expect(box.audio.getSettings().effectsVolume).toBe(1);
    box.audio.setEffectsVolume(-1);
    expect(box.audio.getSettings().effectsVolume).toBe(0);
  });

  it("stops music and effects when they are switched off", () => {
    box.audio.unlock();
    box.audio.setMusicEnabled(true);
    box.audio.setEffectsEnabled(true);
    box.audio.setMusicEnabled(false);
    expect(box.backend.stops).toEqual([FADE_MS]);
    box.audio.setEffectsEnabled(false);
    box.audio.playEffect("hit");
    expect(box.backend.effects).toEqual([]);
  });

  it("keeps music and effect loudness independent", () => {
    box.audio.unlock();
    box.audio.setMusicVolume(0.5);
    box.audio.setEffectsVolume(0.8);
    box.audio.setMusicEnabled(true);
    box.audio.setEffectsEnabled(true);
    expect(box.backend.starts[0]?.gain).toBeCloseTo(0.5);
    box.audio.playEffect("itemPick");
    expect(box.backend.effects[0]?.gain).toBeCloseTo(0.8);
    box.audio.setMusicVolume(0.25);
    expect(box.backend.gains.at(-1)).toBeCloseTo(0.25);
    expect(box.audio.getSettings().effectsVolume).toBeCloseTo(0.8);
  });

  it("reads an older single volume as the two current levels", () => {
    const storage = new MemoryStorage();
    storage.setItem(AUDIO_STORAGE_KEY, JSON.stringify({ volume: 1, musicEnabled: true, effectsEnabled: false }));
    const audio = new AudioManager(new FakeBackend(), storage);
    expect(audio.getSettings().musicEnabled).toBe(false);
    expect(audio.getSettings().effectsEnabled).toBe(true);
    expect(audio.getSettings().musicVolume).toBeCloseTo(MUSIC_GAIN);
    expect(audio.getSettings().effectsVolume).toBeCloseTo(EFFECT_GAIN);
  });

  it("does not stack the same effect inside 80 ms and varies the pitch", () => {
    box.audio.unlock();
    box.audio.setEffectsEnabled(true);
    box.roll(0);
    box.at(0);
    box.audio.playEffect("diceRoll");
    box.at(79);
    box.audio.playEffect("diceRoll");
    box.roll(1);
    box.at(80);
    box.audio.playEffect("diceRoll");
    box.audio.playEffect("hit");
    expect(box.backend.effects.map((effect) => effect.id)).toEqual([
      "diceRoll",
      "diceRoll",
      "hit",
    ]);
    expect(box.backend.effects[0]?.rate).toBeCloseTo(0.96);
    expect(box.backend.effects[1]?.rate).toBeCloseTo(1.04);
  });

  it("pauses music while the tab is hidden and resumes it", () => {
    box.audio.unlock();
    box.audio.setMusicEnabled(true);
    box.audio.setVisible(false);
    expect(box.backend.pauses).toEqual([FADE_MS]);
    box.audio.setVisible(true);
    expect(box.backend.resumesMusic).toEqual([{ gain: MUSIC_GAIN, fadeMs: FADE_MS }]);
  });

  it("does not resume music that was switched off while hidden", () => {
    box.audio.unlock();
    box.audio.setMusicEnabled(true);
    box.audio.setVisible(false);
    box.audio.setMusicEnabled(false);
    box.audio.setVisible(true);
    expect(box.backend.resumesMusic).toEqual([]);
    expect(box.backend.stops).toEqual([FADE_MS]);
  });

  it("keeps the defaults when storage is empty or blocked", () => {
    const empty = setup({
      getItem: () => "",
      setItem: () => undefined,
    });
    expect(empty.audio.getSettings()).toEqual(DEFAULT_SETTINGS);

    const blocked = setup({
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    });
    expect(blocked.audio.getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(() => blocked.audio.setMusicEnabled(true)).not.toThrow();
    expect(blocked.audio.getSettings().musicEnabled).toBe(true);
  });
});
