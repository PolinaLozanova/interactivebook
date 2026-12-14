import {
  MUSIC_ID, MUSIC_LOOP_SOURCE, MUSIC_INTERLUDE_SOURCE, soundSources,
  type EffectId, type MusicId, type SoundId,
} from "./manifest";
import type { AudioBackend } from "./types";

function audibleRange(buffer: AudioBuffer, skipSeconds: number) {
  const blockSize = Math.round(buffer.sampleRate / 4);
  const start = Math.min(Math.round(skipSeconds * buffer.sampleRate), Math.floor(buffer.length / 4));
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const levels: number[] = [];
  for (let from = start; from + blockSize <= buffer.length; from += blockSize) {
    let energy = 0;
    for (const samples of channels) {
      for (let i = from; i < from + blockSize; i++) energy += (samples[i] ?? 0) ** 2;
    }
    levels.push(energy);
  }
  const sorted = [...levels].sort((a, b) => a - b);
  const threshold = (sorted[Math.floor(sorted.length * 0.75)] ?? 0) * 0.24;
  const first = levels.findIndex((level) => level > threshold);
  let last = levels.length - 1;
  while (last > first && (levels[last] ?? 0) <= threshold) last--;
  if (first < 0 || last <= first) return { start, end: buffer.length };
  return { start: start + first * blockSize, end: start + (last + 1) * blockSize };
}

function prepareMusicLoop(context: AudioContext, buffer: AudioBuffer): AudioBuffer {
  const { start, end } = audibleRange(buffer, 5);
  const overlap = Math.min(Math.round(buffer.sampleRate * 1.5), Math.floor((end - start) / 4));
  if (overlap < 2) return buffer;

  const loopEnd = end - overlap;
  const loop = context.createBuffer(buffer.numberOfChannels, loopEnd - start, buffer.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const original = buffer.getChannelData(channel);
    const samples = loop.getChannelData(channel);
    samples.set(original.subarray(start, loopEnd));

    // Continue into the trimmed tail across the wrap, then blend into the opening.
    for (let frame = 0; frame < overlap; frame++) {
      const weight = (1 - Math.cos(Math.PI * frame / (overlap - 1))) / 2;
      const tail = original[loopEnd + frame] ?? 0;
      const head = original[start + frame] ?? 0;
      samples[frame] = tail * (1 - weight) + head * weight;
    }
  }
  return loop;
}

function arrangeMusicLoop(context: AudioContext, theme: AudioBuffer, interlude: AudioBuffer): AudioBuffer {
  const { start, end } = audibleRange(interlude, 0);
  // Whole theme cycles preserve the approved seam at every wrap.
  const repetitions = Math.max(2, Math.round(65 / theme.duration));
  const length = repetitions * theme.length;
  const interludeAt = Math.round(length * 0.4);
  const interludeLength = Math.min(end - start, Math.round(length * 0.9) - interludeAt);
  const fadeIn = Math.min(Math.round(theme.sampleRate * 4), Math.floor(interludeLength / 3));
  const fadeOut = Math.min(Math.round(theme.sampleRate * 6), Math.floor(interludeLength / 3));
  if (fadeIn < 2 || fadeOut < 2) return theme;

  const interludeGain = 0.25;
  const channelCount = Math.max(theme.numberOfChannels, interlude.numberOfChannels);
  const loop = context.createBuffer(channelCount, length, theme.sampleRate);
  for (let channel = 0; channel < channelCount; channel++) {
    const main = theme.getChannelData(Math.min(channel, theme.numberOfChannels - 1));
    const second = interlude.getChannelData(Math.min(channel, interlude.numberOfChannels - 1));
    const samples = loop.getChannelData(channel);
    for (let repeat = 0; repeat < repetitions; repeat++) {
      samples.set(main, repeat * theme.length);
    }
    for (let frame = 0; frame < interludeLength; frame++) {
      const progress = Math.min(1, frame / (fadeIn - 1), (interludeLength - 1 - frame) / (fadeOut - 1));
      const envelope = (1 - Math.cos(Math.PI * progress)) / 2;
      const index = interludeAt + frame;
      const background = samples[index] ?? 0;
      const overlay = (second[start + frame] ?? 0) * envelope * interludeGain;
      samples[index] = background + Math.max(-1 - background, Math.min(1 - background, overlay));
    }
  }
  return loop;
}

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
        const buffer = await context.decodeAudioData(copy);
        if (url !== MUSIC_LOOP_SOURCE) return buffer;

        const theme = prepareMusicLoop(context, buffer);
        try {
          const interlude = await fetch(MUSIC_INTERLUDE_SOURCE);
          if (!interlude.ok) return theme;
          const second = await context.decodeAudioData(await interlude.arrayBuffer());
          return arrangeMusicLoop(context, theme, second);
        } catch {
          return theme;
        }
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
