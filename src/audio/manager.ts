import {
  EFFECT_GAIN,
  FADE_MS,
  EFFECT_GAP_MS,
  MUSIC_GAIN,
  MUSIC_ID,
  PITCH_SPAN,
  type EffectId,
} from "./manifest";
import type { AudioBackend, AudioSettings, StorageLike } from "./types";

export const AUDIO_STORAGE_KEY = "interactivebook.audio.v1";

export const DEFAULT_SETTINGS: AudioSettings = {
  musicEnabled: false,
  effectsEnabled: false,
  musicVolume: MUSIC_GAIN,
  effectsVolume: EFFECT_GAIN,
  hintDismissed: false,
};

export function clampVolume(value: number, fallback = 1): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

export function readSettings(storage: StorageLike | null): AudioSettings {
  if (!storage) return { ...DEFAULT_SETTINGS };
  try {
    const raw = storage.getItem(AUDIO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings> & { volume?: number };
    const legacy = typeof parsed.volume === "number" ? clampVolume(parsed.volume) : null;
    return {
      musicEnabled: false,
      effectsEnabled: false,
      musicVolume: clampVolume(
        typeof parsed.musicVolume === "number"
          ? parsed.musicVolume
          : legacy == null
            ? DEFAULT_SETTINGS.musicVolume
            : legacy * MUSIC_GAIN,
      ),
      effectsVolume: clampVolume(
        typeof parsed.effectsVolume === "number"
          ? parsed.effectsVolume
          : legacy == null
            ? DEFAULT_SETTINGS.effectsVolume
            : legacy * EFFECT_GAIN,
      ),
      hintDismissed: parsed.hintDismissed === true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function writeSettings(storage: StorageLike | null, settings: AudioSettings) {
  if (!storage) return;
  try {
    storage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* empty or blocked storage */
  }
}

export class AudioManager {
  private settings: AudioSettings;
  private unlocked = false;
  private visible = true;
  private playing = false;
  private suspended = false;
  private readonly lastEffect = new Map<EffectId, number>();
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly backend: AudioBackend,
    private readonly storage: StorageLike | null = null,
    private readonly now: () => number = () => Date.now(),
    private readonly random: () => number = Math.random,
  ) {
    this.settings = readSettings(storage);
  }

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Call from a click or key. Audio stays silent until this runs. */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      this.backend.resume();
    } catch {
      /* ignore */
    }
    this.reconcile();
    this.emit();
  }

  /** True only while a channel is on and a gesture has already released the audio. */
  isAudible(): boolean {
    return this.unlocked && (this.settings.musicEnabled || this.settings.effectsEnabled);
  }

  setVisible(visible: boolean) {
    if (this.visible === visible) return;
    this.visible = visible;
    this.reconcile();
  }

  setMusicEnabled(enabled: boolean) {
    if (this.settings.musicEnabled === enabled) return;
    this.settings = { ...this.settings, musicEnabled: enabled };
    if (enabled) this.settings = { ...this.settings, hintDismissed: true };
    this.persist();
    this.reconcile();
  }

  setEffectsEnabled(enabled: boolean) {
    if (this.settings.effectsEnabled === enabled) return;
    this.settings = { ...this.settings, effectsEnabled: enabled };
    if (enabled) this.settings = { ...this.settings, hintDismissed: true };
    this.persist();
  }

  setMusicVolume(volume: number) {
    const next = clampVolume(volume, this.settings.musicVolume);
    if (this.settings.musicVolume === next) return;
    this.settings = { ...this.settings, musicVolume: next };
    this.persist();
    this.reconcile();
  }

  setEffectsVolume(volume: number) {
    const next = clampVolume(volume, this.settings.effectsVolume);
    if (this.settings.effectsVolume === next) return;
    this.settings = { ...this.settings, effectsVolume: next };
    this.persist();
  }

  dismissHint() {
    if (this.settings.hintDismissed) return;
    this.settings = { ...this.settings, hintDismissed: true };
    this.persist();
  }

  playEffect(id: EffectId) {
    if (!this.unlocked || !this.settings.effectsEnabled) return;
    const gain = this.settings.effectsVolume;
    if (gain <= 0) return;
    const at = this.now();
    const previous = this.lastEffect.get(id);
    if (previous != null && at - previous < EFFECT_GAP_MS) return;
    this.lastEffect.set(id, at);
    const rate = 1 + (this.random() * 2 - 1) * PITCH_SPAN;
    try {
      this.backend.playEffect(id, gain, rate);
    } catch {
      /* missing file */
    }
  }

  private persist() {
    writeSettings(this.storage, this.settings);
    this.emit();
  }

  private emit() {
    for (const listener of this.listeners) listener();
  }

  private reconcile() {
    const level = this.settings.musicVolume;
    const canPlay =
      this.unlocked && this.settings.musicEnabled && this.visible && level > 0;

    if (!this.visible && this.playing && this.settings.musicEnabled && this.unlocked) {
      if (!this.suspended) {
        this.suspended = true;
        try {
          this.backend.pauseMusic(FADE_MS);
        } catch {
          /* ignore */
        }
      }
      return;
    }

    if (canPlay) {
      if (this.suspended) {
        this.suspended = false;
        this.playing = true;
        try {
          this.backend.resumeMusic(level, FADE_MS);
        } catch {
          /* ignore */
        }
        return;
      }
      if (!this.playing) {
        this.playing = true;
        try {
          this.backend.startMusic(MUSIC_ID, level, FADE_MS);
        } catch {
          /* ignore */
        }
        return;
      }
      try {
        this.backend.setMusicGain(level);
      } catch {
        /* ignore */
      }
      return;
    }

    if (this.playing || this.suspended) {
      this.playing = false;
      this.suspended = false;
      try {
        this.backend.stopMusic(FADE_MS);
      } catch {
        /* ignore */
      }
    }
  }
}
