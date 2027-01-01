import { playChoiceClick } from "@/audio/audio";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { LivingCover } from "./phone/LivingCover";

export function StartScreen() {
  const { hasSave, staleSave, startNew, continueSave, endings } = useGame();
  const [titleTop, titleEnd] = UI.title.split(/(?<=,) /u);
  const primary = "book-action cursor-pointer rounded-lg bg-bronze font-semibold text-ink hover:brightness-110";
  const secondary = "book-action cursor-pointer rounded-lg border border-line bg-raised font-semibold text-paper hover:border-bronze";

  return (
    <main className="book-shell start-screen cover-screen text-center">
      <div className="cover-stage">
        <LivingCover title={[titleTop ?? "", titleEnd]} />
        <div className="cover-controls">
            <div className="cover-actions">
              <div className="cover-action-heading">
                {staleSave && <p className="cover-note">{UI.saveStale}</p>}
              </div>
              {/* The main one stands on the right, where the thumb is. */}
              <div className="cover-button-row">
                <button type="button" className={hasSave ? secondary : primary}
                  onClick={() => { playChoiceClick(); startNew(); }}>
                  {hasSave || endings.length > 0 ? UI.newGame : UI.openBook}
                </button>
                {hasSave && (
                  <button type="button" className={primary} onClick={() => { playChoiceClick(); continueSave(); }}>
                    {UI.continueReading}
                  </button>
                )}
              </div>
            </div>
        </div>
      </div>
    </main>
  );
}
