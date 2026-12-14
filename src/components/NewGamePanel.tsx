import { useRef } from "react";
import { playChoiceClick } from "@/audio/audio";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { DialogCloseButton } from "./book/DialogCloseButton";
import { useDialogFocus } from "./book/useDialogFocus";

export function NewGamePanel({ sound = true }: { sound?: boolean }) {
  const { askNewGame, unfinished, beginWithSameCast, beginWithNewNames, cancelNew } =
    useGame();
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogFocus(askNewGame, cancelNew, null, panelRef);
  if (!askNewGame) return null;

  return (
    <div className="combat-overlay start-confirm-overlay">
      <div
        ref={panelRef}
        className="ui-dialog w-full max-w-md rounded-xl border border-line bg-panel p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-game-title"
        onClick={(event) => event.stopPropagation()}
      >
        <DialogCloseButton onClose={cancelNew} />
        <p id="new-game-title" className="pe-12 font-serif text-lg text-paper">
          {unfinished ? UI.newGameWipe : UI.newGame}
        </p>
        <div className="mt-5 grid gap-2 md:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              if (sound) playChoiceClick();
              beginWithSameCast();
            }}
            className="book-action min-h-12 cursor-pointer rounded-lg bg-bronze px-3 py-2 font-semibold text-ink"
          >
            {UI.samePeople}
          </button>
          <button
            type="button"
            onClick={() => {
              if (sound) playChoiceClick();
              beginWithNewNames();
            }}
            className="book-action min-h-12 cursor-pointer rounded-lg border border-line px-3 py-2 font-semibold text-paper"
          >
            {UI.newNames}
          </button>
        </div>
      </div>
    </div>
  );
}
