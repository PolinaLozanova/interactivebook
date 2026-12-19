import { useRef } from "react";
import { playChoiceClick } from "@/audio/audio";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { NewGamePanel } from "./NewGamePanel";
import { EndingGalleryButton } from "./book/EndingGalleryButton";

export function StartScreen() {
  const { hasSave, staleSave, startNew, continueSave, endings } = useGame();
  const newGameRef = useRef<HTMLButtonElement>(null);

  return (
    <main className="book-shell start-screen mx-auto flex min-h-dvh max-w-xl flex-col justify-center text-center">
      <h1 className="font-serif text-5xl font-semibold text-paper">{UI.title}</h1>
      <div className="mt-10 flex flex-col gap-3">
        {staleSave ? (
          <p className="font-serif text-base leading-relaxed text-muted">
            {UI.saveStale}
          </p>
        ) : null}
        <div className="grid auto-cols-fr grid-flow-col gap-2">
          {hasSave ? (
            <button
              type="button"
              onClick={() => {
                playChoiceClick();
                continueSave();
              }}
              className="book-action min-h-12 cursor-pointer rounded-lg bg-bronze px-2 py-3 font-semibold text-ink hover:brightness-110 sm:px-4"
            >
              {UI.continue}
            </button>
          ) : null}
          <button
            ref={newGameRef}
            type="button"
            onClick={() => {
              playChoiceClick();
              startNew();
            }}
            className="book-action min-h-12 cursor-pointer rounded-lg border border-line bg-raised px-2 py-3 font-semibold text-paper hover:border-bronze sm:px-4"
          >
            {UI.newGame}
          </button>
        </div>
        {endings.length > 0 && (
          <EndingGalleryButton className="book-action min-h-12 cursor-pointer rounded-lg border border-line bg-raised px-2 py-3 font-semibold text-paper hover:border-bronze sm:px-4" />
        )}
      </div>
      <p className="mt-8 text-sm leading-relaxed text-muted">{UI.saveNote}</p>

      <NewGamePanel />
    </main>
  );
}
