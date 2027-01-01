import { Capacitor, registerPlugin } from "@capacitor/core";
import { inFrame } from "./frame";

/** The phone's motor: a made choice, a rolling and a landed die, a blow given and a wound taken. */
const KEY = "book_haptics";

type Pattern = {
  /** Pause and buzz in turn, in milliseconds, starting with a pause. */
  timings: readonly number[];
  /** Strength of each part, 0-255. Used where the motor can change its strength. */
  strengths: readonly number[];
};

/** Under about 30 ms many phone motors do not even start, so nothing here is shorter. */
const PATTERNS = {
  choice: { timings: [0, 35], strengths: [0, 150] },
  roll: { timings: [0, 30, 70, 30, 80, 30, 95, 30], strengths: [0, 90, 0, 100, 0, 115, 0, 130] },
  land: { timings: [0, 50], strengths: [0, 190] },
  strike: { timings: [0, 70], strengths: [0, 215] },
  last: { timings: [0, 90, 380, 45, 640, 190], strengths: [0, 255, 0, 120, 0, 255] },
  hurt: { timings: [0, 110, 60, 170], strengths: [0, 255, 0, 230] },
} as const satisfies Record<string, Pattern>;

type NativeHaptics = {
  vibrate(pattern: { timings: number[]; strengths: number[] }): Promise<void>;
};

/** In the app the motor is reached directly: the web page's own way is silent on many phones. */
const native = Capacitor.isNativePlatform() ? registerPlugin<NativeHaptics>("BookHaptics") : null;

/** On a tablet the book runs in a frame, and only the page around it reaches the motor. */
type Outer = { bookHaptic?: (kind: keyof typeof PATTERNS) => void; bookCanVibrate?: () => boolean };
const outer = (): Outer | null => (inFrame() ? (window.parent as unknown as Outer) : null);

export function canVibrate(): boolean {
  const around = outer();
  if (around?.bookCanVibrate) return around.bookCanVibrate();
  if (native) return true;
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

export function hapticsEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setHapticsEnabled(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* blocked */
  }
  if (on) haptic("choice");
}

export function haptic(kind: keyof typeof PATTERNS): void {
  if (!canVibrate() || !hapticsEnabled()) return;
  const around = outer();
  if (around?.bookHaptic) return around.bookHaptic(kind);
  const { timings, strengths } = PATTERNS[kind];
  if (native) {
    void native.vibrate({ timings: [...timings], strengths: [...strengths] }).catch(() => undefined);
    return;
  }
  // The web version starts with a buzz, not with a pause.
  navigator.vibrate(timings.slice(1));
}
