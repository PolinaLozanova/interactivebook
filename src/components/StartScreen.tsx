import { useRef } from "react";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { useDialogFocus } from "./book/useDialogFocus";

export function StartScreen() {
  const {
    hasSave,
    staleSave,
    startNew,
    continueSave,
    askNewGame,
    confirmNew,
    cancelNew,
  } = useGame();
  const newGameRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  useDialogFocus(askNewGame, cancelNew, newGameRef.current, confirmRef);

  return (
    <main className="book-shell mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-5 py-12">
      <p className="font-serif text-sm tracking-wide text-bronze">{UI.kicker}</p>
      <h1 className="mt-2 font-serif text-5xl font-semibold text-paper">{UI.title}</h1>
      <p className="mt-6 font-serif text-lg leading-relaxed text-muted">
        Дъждът е започнал преди разсъмване.
      </p>
      <div className="mt-10 flex flex-col gap-3">
        {staleSave ? (
          <p className="font-serif text-base leading-relaxed text-muted">
            {UI.saveStale}
          </p>
        ) : null}
        {hasSave ? (
          <button
            type="button"
            onClick={continueSave}
            className="min-h-12 cursor-pointer rounded-lg bg-bronze px-4 py-3 text-base font-semibold text-ink hover:brightness-110"
          >
            {UI.continue}
          </button>
        ) : null}
        <button
          ref={newGameRef}
          type="button"
          onClick={startNew}
          className="min-h-12 cursor-pointer rounded-lg border border-line bg-raised px-4 py-3 text-base font-semibold text-paper hover:border-bronze"
        >
          {UI.newGame}
        </button>
      </div>
      <p className="mt-8 text-sm leading-relaxed text-muted">{UI.saveNote}</p>

      {askNewGame ? (
        <div className="combat-overlay start-confirm-overlay">
          <div
            ref={confirmRef}
            className="ui-dialog w-full max-w-md rounded-xl border border-line bg-panel p-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-new"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label={UI.close}
              onClick={cancelNew}
            >
              ×
            </button>
            <p id="confirm-new" className="font-serif text-lg text-paper">
              {UI.confirmNew}
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={confirmNew}
                className="min-h-12 flex-1 cursor-pointer rounded-lg bg-bronze px-3 py-2 font-semibold text-ink"
              >
                {UI.confirmYes}
              </button>
              <button
                type="button"
                onClick={cancelNew}
                className="min-h-12 flex-1 cursor-pointer rounded-lg border border-line px-3 py-2 font-semibold text-paper"
              >
                {UI.confirmNo}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
