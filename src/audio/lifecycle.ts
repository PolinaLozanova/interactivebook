import { getAudio } from "./audio";

/**
 * Listens for the whole life of the app, not only on the reading page: leaving from the cover or
 * from the last page used to leave the music playing. The Android shell calls `bookShown` too.
 */
export function watchAppVisibility(): void {
  const audio = getAudio();
  const read = () => audio.setVisible(document.visibilityState !== "hidden");
  document.addEventListener("visibilitychange", read);
  window.addEventListener("pagehide", () => audio.setVisible(false));
  window.addEventListener("pageshow", read);
  (window as unknown as { bookShown: (shown: boolean) => void }).bookShown = (shown) => audio.setVisible(shown);
  read();
}
