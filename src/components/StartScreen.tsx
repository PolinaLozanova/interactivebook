import { useEffect, useRef, useState } from "react";
import { playChoiceClick } from "@/audio/audio";
import { hasCastRecord } from "@/content/cast";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { EndingGalleryButton } from "./book/EndingGalleryButton";

export function StartScreen() {
  const { hasSave, staleSave, startNew, continueSave, endings, askNewGame,
    unfinished, beginWithSameCast, beginWithNewNames, cancelNew } = useGame();
  const [coverUnavailable, setCoverUnavailable] = useState(false);
  const newGameButton = useRef<HTMLButtonElement>(null);
  const confirmationTitle = useRef<HTMLHeadingElement>(null);
  const wasConfirming = useRef(false);

  useEffect(() => {
    if (askNewGame) {
      wasConfirming.current = true;
      confirmationTitle.current?.focus({ preventScroll: true });
      const onKey = (event: KeyboardEvent) => {
        if (event.key === "Escape") cancelNew();
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
    if (wasConfirming.current) {
      wasConfirming.current = false;
      newGameButton.current?.focus({ preventScroll: true });
    }
  }, [askNewGame, cancelNew]);

  const primary = "book-action cursor-pointer rounded-lg bg-bronze font-semibold text-ink hover:brightness-110";
  const secondary = "book-action cursor-pointer rounded-lg border border-line bg-raised font-semibold text-paper hover:border-bronze";
  const canConfirm = hasCastRecord() || askNewGame;

  return (
    <main className="book-shell start-screen cover-screen text-center">
      <div className="desk-scene" aria-hidden="true">
        <div className="desk-scene-photo" />
        <div className="desk-scene-veil" />
      </div>
      <div className="cover-stage">
        <div className="cover-book">
          {coverUnavailable ? (
            <h1 className="cover-fallback font-serif">{UI.title}</h1>
          ) : (
            <img className="cover-image" src="/images/book-cover.webp" alt={UI.title}
              fetchPriority="high" onError={() => setCoverUnavailable(true)} />
          )}
        </div>
        <div className="cover-controls">
          {canConfirm && (
            <section className="cover-actions cover-confirm" aria-labelledby="cover-confirm-title" inert={!askNewGame}>
              <div className="cover-action-heading">
                <h2 ref={confirmationTitle} tabIndex={-1} id="cover-confirm-title" className="cover-confirm-title">
                  {UI.coverRestartTitle}
                </h2>
                {unfinished && <p className="cover-note">{UI.coverRestartWarning}</p>}
              </div>
              <div className="cover-button-row">
                <button type="button" className={primary} onClick={() => { playChoiceClick(); beginWithSameCast(); }}>
                  {UI.coverSameNames}
                </button>
                <button type="button" className={secondary} onClick={() => { playChoiceClick(); beginWithNewNames(); }}>
                  {UI.newNames}
                </button>
              </div>
              <button type="button" className="cover-back" onClick={() => { playChoiceClick(); cancelNew(); }}>
                {UI.coverBack}
              </button>
            </section>
          )}
            <div className="cover-actions" inert={askNewGame}>
              <div className="cover-action-heading">
                {staleSave && <p className="cover-note">{UI.saveStale}</p>}
              </div>
              <div className="cover-button-row">
                {hasSave && (
                  <button type="button" className={primary} onClick={() => { playChoiceClick(); continueSave(); }}>
                    {UI.continueReading}
                  </button>
                )}
                <button ref={newGameButton} type="button" className={hasSave ? secondary : primary}
                  onClick={() => { playChoiceClick(); startNew(); }}>
                  {hasSave || endings.length > 0 ? UI.newGame : UI.openBook}
                </button>
              </div>
              <div className="cover-footer">
                {endings.length > 0 && <EndingGalleryButton className="cover-back" />}
                <p className="cover-note">{UI.saveNote}</p>
              </div>
            </div>
        </div>
      </div>
    </main>
  );
}
