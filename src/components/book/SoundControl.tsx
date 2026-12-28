import { useEffect, useId, useRef, useState } from "react";
import { getAudio } from "@/audio/audio";
import type { AudioSettings } from "@/audio/types";
import { UI } from "@/content/ui";
import { CheckIcon, CaretIcon, SpeakerIcon } from "./UiIcons";

export function SoundControl({
  firstSpread,
  forceClose,
  onBeforeOpen,
}: {
  firstSpread: boolean;
  forceClose: boolean;
  onBeforeOpen: () => void;
}) {
  const audio = getAudio();
  const [settings, setSettings] = useState<AudioSettings>(() => audio.getSettings());
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => audio.subscribe(() => setSettings(audio.getSettings())), [audio]);

  useEffect(() => {
    if (forceClose) setOpen(false);
  }, [forceClose]);

  useEffect(() => {
    if (!open) return;

    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      button.current?.focus();
    }

    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (button.current?.contains(target) || menu.current?.contains(target)) return;
      setOpen(false);
    }

    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [open]);

  const soundOn = audio.isAudible();
  const showHint =
    firstSpread &&
    !open &&
    !settings.hintDismissed &&
    !settings.musicEnabled &&
    !settings.effectsEnabled;

  return (
    <div className="type-anchor sound-anchor">
      <button
        ref={button}
        type="button"
        className={soundOn ? "book-toolbar-btn is-live" : "book-toolbar-btn"}
        aria-label={soundOn ? UI.soundOn : UI.soundOff}
        aria-pressed={soundOn}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => {
          if (!open) {
            audio.dismissHint();
            onBeforeOpen();
          }
          setOpen((value) => !value);
        }}
      >
        <SpeakerIcon on={soundOn} />
        <CaretIcon />
      </button>
      {open ? (
        <div
          ref={menu}
          id={menuId}
          className="type-menu sound-menu"
          role="dialog"
          aria-label={UI.soundMenu}
        >
          <SoundSettings />
        </div>
      ) : null}
      {showHint ? (
        <div className="sound-hint" role="note">
          <span>{UI.soundHint}</span>
          <button
            type="button"
            className="sound-hint-dismiss"
            aria-label={UI.soundHintDismiss}
            onClick={() => audio.dismissHint()}
          >
            ×
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** The two switches and their levels, shared by the desktop menu and the phone sheet. */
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
          aria-label={UI.effectsVolume}
          onChange={(event) => audio.setEffectsVolume(Number(event.target.value))}
        />
      </label>
    </>
  );
}
