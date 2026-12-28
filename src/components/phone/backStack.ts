/**
 * The phone's Back button. Whatever is on top answers first: an open sheet closes, then a page
 * turns back, then the book returns to its cover. With nothing left the app itself may close.
 *
 * One spare history entry stands for "there is something to go back to". A native shell can skip
 * the history and call `window.bookBack()`; it returns false when the press is not ours.
 */
type Layer = { answer: () => void; level: number };

/** What lies on what. Mounting order alone would put the whole book above its own page. */
export const BACK_LEVEL = { book: 0, page: 1, sheet: 2 } as const;

export type BackHistory = {
  push: () => void;
  back: () => void;
  /** Runs the task after the current changes have settled. */
  later: (task: () => void) => void;
};

export function createBackStack(history: BackHistory) {
  const layers: Layer[] = [];
  let spare = false;
  let leaving = false;
  let queued = false;

  const sync = () => {
    queued = false;
    if (leaving) return;
    if (layers.length > 0 && !spare) {
      spare = true;
      history.push();
    } else if (layers.length === 0 && spare) {
      spare = false;
      leaving = true;
      history.back();
    }
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    history.later(sync);
  };

  /** The highest layer, and among equals the one that opened last. */
  const top = () => layers.reduce<Layer | undefined>(
    (best, layer) => (!best || layer.level >= best.level ? layer : best), undefined);

  return {
    add(answer: () => void, level: number = BACK_LEVEL.sheet): () => void {
      const layer = { answer, level };
      layers.push(layer);
      schedule();
      return () => {
        const at = layers.indexOf(layer);
        if (at >= 0) layers.splice(at, 1);
        schedule();
      };
    },
    /** A history step back has happened. */
    popped() {
      if (leaving) {
        leaving = false;
        schedule();
        return;
      }
      spare = false;
      top()?.answer();
      schedule();
    },
    /** Back asked for directly, without the history. */
    press(): boolean {
      const layer = top();
      if (!layer) return false;
      layer.answer();
      return true;
    },
  };
}

type BackStack = ReturnType<typeof createBackStack>;
let shared: BackStack | null = null;

export function backStack(): BackStack {
  if (shared) return shared;
  const stack = createBackStack({
    push: () => window.history.pushState({ book: "back" }, ""),
    back: () => window.history.back(),
    later: (task) => window.setTimeout(task, 0),
  });
  window.addEventListener("popstate", () => stack.popped());
  (window as unknown as { bookBack: () => boolean }).bookBack = () => stack.press();
  shared = stack;
  return stack;
}
