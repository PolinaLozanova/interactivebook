/** Short touches of the phone's motor: a made choice and a landed die. Silent where there is no motor. */
const KEY = "book_haptics";

const PATTERNS = {
  choice: 18,
  roll: [8, 70, 8, 70, 8],
  land: 28,
} as const;

export function canVibrate(): boolean {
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
  const pattern = PATTERNS[kind];
  navigator.vibrate(typeof pattern === "number" ? pattern : [...pattern]);
}
