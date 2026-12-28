import { useLayoutEffect, type RefObject } from "react";

/** Reading text stays above 14px at this share, so nothing gets smaller than a reader can manage. */
export const FIT_MIN = 0.74;

/** The largest share between `min` and `from` at which the content fits. */
export function largestFit(fits: (share: number) => boolean, from = 1, min = FIT_MIN, otherwise = min): number {
  if (fits(from)) return from;
  if (!fits(min)) return otherwise;
  let low = min;
  let high = from;
  for (let step = 0; step < 6; step += 1) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return low;
}

/**
 * Shrinks a dialog just enough to show all of it at once. Within one opening it only ever gets
 * smaller, so the text does not jump between rolls. An opened explanation scrolls instead.
 * A list too long for the screen keeps its full size and scrolls between its heading and its button.
 */
export function useFit(dialogRef: RefObject<HTMLElement | null>, mode: boolean | "list") {
  const enabled = mode !== false;
  const list = mode === "list";
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const body = dialog?.querySelector<HTMLElement>(".parchment-body");
    if (!enabled || !dialog || !body) return;
    // A reader who chose larger letters still ends at the same readable size.
    const scale = Number.parseFloat(getComputedStyle(dialog).getPropertyValue("--book-scale")) || 1;
    const min = FIT_MIN / Math.max(1, scale);
    let share = 1;
    const fits = (next: number) => {
      dialog.style.setProperty("--fit", String(next));
      return body.scrollHeight <= body.clientHeight + 1;
    };
    const measure = (fresh: boolean) => {
      if (body.querySelector("details[open]")) return;
      share = largestFit(fits, fresh ? 1 : share, min, list ? 1 : min);
      fits(share);
    };
    const refresh = () => measure(true);
    refresh();
    // Fonts and pictures arrive after the first measurement and may leave more room than it found.
    document.fonts?.addEventListener("loadingdone", refresh);
    dialog.addEventListener("load", refresh, true);
    const sizes = new ResizeObserver(() => measure(false));
    const watch = () => {
      sizes.disconnect();
      for (const part of [...dialog.children, ...body.children]) sizes.observe(part);
    };
    watch();
    const observer = new MutationObserver(() => { watch(); measure(false); });
    observer.observe(dialog, { childList: true, subtree: true, characterData: true });
    window.addEventListener("resize", refresh);
    return () => {
      document.fonts?.removeEventListener("loadingdone", refresh);
      dialog.removeEventListener("load", refresh, true);
      observer.disconnect();
      sizes.disconnect();
      window.removeEventListener("resize", refresh);
    };
  }, [dialogRef, enabled, list]);
}
