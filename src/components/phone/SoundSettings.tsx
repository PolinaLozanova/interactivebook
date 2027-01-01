import { useEffect, useState, type CSSProperties } from "react";
import { getAudio } from "@/audio/audio";
import type { AudioSettings } from "@/audio/types";
import { UI } from "@/content/ui";
import { CheckIcon } from "@/components/book/UiIcons";

/** The two switches and their levels. */
export function SoundSettings() {
  const audio = getAudio();
  const [settings, setSettings] = useState<AudioSettings>(() => audio.getSettings());
  useEffect(() => audio.subscribe(() => setSettings(audio.getSettings())), [audio]);
  return (
    <>
      <button
        type="button"
        className="type-option"
        aria-pressed={settings.musicEnabled}
        onClick={() => {
          audio.unlock();
          audio.setMusicEnabled(!settings.musicEnabled);
        }}
      >
        <span className="type-check">{settings.musicEnabled ? <CheckIcon /> : null}</span>
        {UI.music}
      </button>
      <button
        type="button"
        className="type-option"
        aria-pressed={settings.effectsEnabled}
        onClick={() => {
          audio.unlock();
          audio.setEffectsEnabled(!settings.effectsEnabled);
        }}
      >
        <span className="type-check">{settings.effectsEnabled ? <CheckIcon /> : null}</span>
        {UI.effects}
      </button>
      <label className="sound-volume">
        <span>{UI.musicVolume}</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={settings.musicVolume}
          style={{ "--level": settings.musicVolume } as CSSProperties}
          aria-label={UI.musicVolume}
          onChange={(event) => audio.setMusicVolume(Number(event.target.value))}
        />
      </label>
      <label className="sound-volume">
        <span>{UI.effectsVolume}</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={settings.effectsVolume}
          style={{ "--level": settings.effectsVolume } as CSSProperties}
          aria-label={UI.effectsVolume}
          onChange={(event) => audio.setEffectsVolume(Number(event.target.value))}
        />
      </label>
    </>
  );
}
