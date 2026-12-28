import { useSyncExternalStore } from "react";

/** An upright phone, or a phone on its side. Everything else keeps the book on the desk. */
export const PHONE_QUERY = "(max-width: 767px), (orientation: landscape) and (max-height: 500px)";

const query = () => window.matchMedia(PHONE_QUERY);

function subscribe(onChange: () => void) {
  const media = query();
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function usePhone(): boolean {
  return useSyncExternalStore(subscribe, () => query().matches, () => false);
}

/** The style sheet reads the same answer from the root element. */
export function markPhone(root: HTMLElement = document.documentElement): void {
  const media = query();
  const mark = () => root.classList.toggle("is-phone", media.matches);
  mark();
  media.addEventListener("change", mark);
}
