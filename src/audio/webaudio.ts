import { MUSIC_ID, soundSources, type EffectId, type MusicId, type SoundId } from "./manifest";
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
  private musicToken = 0;
  private pauseTimer = 0;
  private offset = 0;
  private mode: "off" | "play" | "pause" = "off";

  resume() {
    const context = this.ensureContext();
    if (context?.state === "suspended") {
      void context.resume().catch(() => undefined);
    }
  }

  playEffect(id: EffectId, gain: number, rate: number) {
    const context = this.ensureContext();
    if (!context) return;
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
    if (!buffer || context.state === "closed") return;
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
    try {
      this.music.source.stop();
    } catch {
      /* already stopped */
    }
    this.music.source.disconnect();
    this.music.gain.disconnect();
    this.music = null;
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
        const copy = bytes.slice(0);
        return await context.decodeAudioData(copy);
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
