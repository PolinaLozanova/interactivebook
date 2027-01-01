import {
  MUSIC_ID, soundSources,
  type EffectId, type MusicId, type PlaceId, type SoundId,
} from "./manifest";
import type { AudioBackend } from "./types";

type MusicVoice = {
  source: AudioBufferSourceNode;
  gain: GainNode;
  startedAt: number;
};

/**
 * Decodes on first use and loops a buffer, so the join is the sample itself
 * rather than a new file request.
 */
export class WebAudioBackend implements AudioBackend {
  private context: AudioContext | null = null;
  private readonly cache = new Map<SoundId, Promise<AudioBuffer | null>>();
  private music: MusicVoice | null = null;
  private place: { id: PlaceId; voice: MusicVoice } | null = null;
  private placeToken = 0;
  private musicToken = 0;
  private pauseTimer = 0;
  private offset = 0;
  private mode: "off" | "play" | "pause" = "off";
  private asleep = false;

  sleep() {
    this.asleep = true;
    void this.context?.suspend().catch(() => undefined);
  }

  wake() {
    this.asleep = false;
    void this.context?.resume().catch(() => undefined);
  }

  resume() {
    if (this.asleep) return;
    const context = this.ensureContext();
    if (context?.state === "suspended") {
      void context.resume().catch(() => undefined);
    }
  }

  async mayPlay(): Promise<boolean> {
    const context = this.ensureContext();
    if (!context) return false;
    if (context.state === "running") return true;
    // A browser that waits for a touch never answers.
    const late = new Promise<void>((resolve) => window.setTimeout(resolve, 250));
    await Promise.race([context.resume().catch(() => undefined), late]);
    return this.context?.state === "running";
  }

  prepare(ids: readonly EffectId[]) {
    const context = this.ensureContext();
    if (context) for (const id of ids) void this.load(context, id);
  }

  playEffect(id: EffectId, gain: number, rate: number) {
    const context = this.ensureContext();
    if (!context || this.asleep) return;
    void this.spawn(context, id, gain, rate);
  }

  startMusic(id: MusicId, gain: number, fadeMs: number) {
    this.mode = "play";
    this.offset = 0;
    this.beginMusic(id, gain, fadeMs);
  }

  stopMusic(fadeMs: number) {
    this.mode = "off";
    this.musicToken += 1;
    this.offset = 0;
    this.fadeOut(fadeMs, true);
  }

  pauseMusic(fadeMs: number) {
    this.mode = "pause";
    this.fadeOut(fadeMs, false);
  }

  resumeMusic(gain: number, fadeMs: number) {
    this.mode = "play";
    window.clearTimeout(this.pauseTimer);
    if (this.music && this.context) {
      this.ramp(this.music.gain, gain, fadeMs);
      return;
    }
    this.beginMusic(MUSIC_ID, gain, fadeMs);
  }

  setMusicGain(gain: number) {
    if (!this.music || !this.context) return;
    const now = this.context.currentTime;
    this.music.gain.gain.cancelScheduledValues(now);
    this.music.gain.gain.setValueAtTime(gain, now);
  }

  dipMusic(gain: number, holdMs: number) {
    if (!this.music || !this.context || this.mode !== "play") return;
    const level = this.music.gain.gain;
    const now = this.context.currentTime;
    const back = now + holdMs / 1000;
    level.cancelScheduledValues(now);
    level.setValueAtTime(level.value, now);
    level.linearRampToValueAtTime(gain * 0.12, now + 0.12);
    level.setValueAtTime(gain * 0.12, back);
    level.linearRampToValueAtTime(gain, back + 1.4);
  }

  setPlace(id: PlaceId | null, gain: number, fadeMs: number) {
    const token = ++this.placeToken;
    if (id && this.place?.id === id) {
      this.ramp(this.place.voice.gain, gain, fadeMs);
      return;
    }
    const left = this.place?.voice;
    this.place = null;
    if (left) {
      this.ramp(left.gain, 0, fadeMs);
      window.setTimeout(() => this.cut(left), fadeMs + 60);
    }
    const context = id ? this.ensureContext() : null;
    if (!id || !context) return;
    void this.load(context, id).then((buffer) => {
      if (!buffer || token !== this.placeToken) return;
      // Not always from the same drop of rain.
      const voice = this.connect(context, buffer, true, Math.random() * buffer.duration);
      this.ramp(voice.gain, gain, fadeMs);
      this.place = { id, voice };
    });
  }

  private beginMusic(id: MusicId, gain: number, fadeMs: number) {
    const context = this.ensureContext();
    if (!context) return;
    const token = ++this.musicToken;
    window.clearTimeout(this.pauseTimer);
    void this.load(context, id).then((buffer) => {
      if (!buffer || token !== this.musicToken || this.mode !== "play") return;
      this.cutMusic();
      const voice = this.connect(context, buffer, true, this.offset);
      this.offset = 0;
      this.ramp(voice.gain, gain, fadeMs);
      this.music = voice;
    });
  }

  private fadeOut(fadeMs: number, forgetPlace: boolean) {
    window.clearTimeout(this.pauseTimer);
    const voice = this.music;
    const context = this.context;
    if (!voice || !context) {
      if (forgetPlace) this.cutMusic();
      return;
    }
    const duration = voice.source.buffer?.duration ?? 0;
    if (!forgetPlace && duration > 0) {
      const elapsed = context.currentTime - voice.startedAt;
      this.offset = ((elapsed % duration) + duration) % duration;
    }
    this.ramp(voice.gain, 0, fadeMs);
    const token = this.musicToken;
    this.pauseTimer = window.setTimeout(() => {
      if (!forgetPlace && token !== this.musicToken) return;
      this.cutMusic();
    }, fadeMs);
  }

  private async spawn(
    context: AudioContext,
    id: EffectId,
    gainAmount: number,
    rate: number,
  ) {
    try {
      if (context.state !== "running") await context.resume();
    } catch {
      return;
    }
    const buffer = await this.load(context, id);
    if (!buffer || this.asleep || context.state === "closed") return;
    try {
      if (context.state !== "running") await context.resume();
    } catch {
      return;
    }
    const gain = context.createGain();
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(rate, context.currentTime);
    source.connect(gain);
    gain.connect(context.destination);
    gain.gain.setValueAtTime(Math.max(0, gainAmount), context.currentTime);
    source.start(0);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
  }

  private connect(
    context: AudioContext,
    buffer: AudioBuffer,
    loop: boolean,
    offset: number,
  ): MusicVoice {
    const gain = context.createGain();
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(gain);
    gain.connect(context.destination);
    gain.gain.setValueAtTime(0, context.currentTime);
    const startAt = ((offset % buffer.duration) + buffer.duration) % buffer.duration;
    source.start(0, startAt);
    return { source, gain, startedAt: context.currentTime - startAt };
  }

  private ramp(gain: GainNode, target: number, fadeMs: number) {
    const context = this.context;
    if (!context) return;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(Math.max(0, target), now + fadeMs / 1000);
  }

  private cutMusic() {
    if (!this.music) return;
    this.cut(this.music);
    this.music = null;
  }

  private cut(voice: MusicVoice) {
    try {
      voice.source.stop();
    } catch {
      /* already stopped */
    }
    voice.source.disconnect();
    voice.gain.disconnect();
  }

  private load(context: AudioContext, id: SoundId): Promise<AudioBuffer | null> {
    const cached = this.cache.get(id);
    if (cached) return cached;
    const pending = this.decodeFirst(context, id)
      .then((buffer) => {
        if (!buffer) this.cache.delete(id);
        return buffer;
      })
      .catch(() => {
        this.cache.delete(id);
        return null;
      });
    this.cache.set(id, pending);
    return pending;
  }

  private async decodeFirst(context: AudioContext, id: SoundId): Promise<AudioBuffer | null> {
    for (const url of soundSources(id)) {
      try {
        const response = await fetch(url);
        if (!response.ok) continue;
        const bytes = await response.arrayBuffer();
        return await context.decodeAudioData(bytes);
      } catch {
        /* try the next format */
      }
    }
    return null;
  }

  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;
    if (typeof window === "undefined") return null;
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    try {
      this.context = new Ctx();
      return this.context;
    } catch {
      return null;
    }
  }
}
