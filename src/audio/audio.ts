import { AudioManager } from "./manager";
import type { StorageLike } from "./types";
import { WebAudioBackend } from "./webaudio";

let singleton: AudioManager | null = null;

function browserStorage(): StorageLike | null {
  if (typeof localStorage === "undefined") return null;
  return {
    getItem(key) {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        /* blocked */
      }
    },
  };
}

export function playChoiceClick(): void {
  const audio = getAudio();
  audio.unlock();
  audio.playEffect("choiceClick");
}

export function getAudio(): AudioManager {
  if (!singleton) {
    singleton = new AudioManager(new WebAudioBackend(), browserStorage());
  }
  return singleton;
}
