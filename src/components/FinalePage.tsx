import { playChoiceClick } from "@/audio/audio";
import { MET_KEYS, getResults, quietMissedLine, unmetLine } from "@/content/cast";
import { UI } from "@/content/ui";
import { isGraveEnding } from "@/engine/reading";
import { useGame } from "@/game/GameProvider";
import { EndingGalleryButton } from "./book/EndingGalleryButton";

export function FinalePage() {
  const { state, presentation, beginWithSameCast, beginWithNewNames } = useGame();
  const results = getResults(state.met, state.sceneId);
  const missed = MET_KEYS.filter((key) => !results.metKeys.includes(key));
  const grave = isGraveEnding(state);
  const tally = UI.metOf
    .replace("{x}", String(results.metCount))
    .replace("{y}", String(MET_KEYS.length));

  return (
    <main className="book-shell">
      <div className="desk-scene" aria-hidden="true">
        <div className="desk-scene-photo" />
        <div className="desk-scene-veil" />
      </div>
      <div className="book-stage">
        <div className="book-spread single">
          <article
            className="folio single-leaf"
            style={{ ["--book-scale" as string]: String(presentation.fontScale / 100) }}
          >
            <div className="folio-flow cast-copy">
              <h1 className={grave ? "sr-only" : "folio-title"}>{UI.title}</h1>
              <p className="folio-p">{tally}</p>
              {grave ? (
                missed.length > 0 ? <p className="folio-p">{quietMissedLine(missed)}</p> : null
              ) : (
                missed.map((key) => (
                  <p key={key} className="folio-p">
                    {unmetLine(key)}
                  </p>
                ))
              )}
              {!grave && missed.length === 0 ? <p className="folio-p">{UI.metAll}</p> : null}
              <div className="cast-actions">
                <button
                  type="button"
                  className="choice-btn"
                  onClick={() => {
                    playChoiceClick();
                    beginWithSameCast();
                  }}
                >
                  {UI.newGame}
                </button>
                <button
                  type="button"
                  className="choice-btn"
                  onClick={() => {
                    playChoiceClick();
                    beginWithNewNames();
                  }}
                >
                  {UI.newGameNewNames}
                </button>
              </div>
              <EndingGalleryButton className="choice-btn" />
              <div className="finale-share" />
            </div>
          </article>
        </div>
      </div>
    </main>
  );
}
