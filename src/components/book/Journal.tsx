import { UI } from "@/content/ui";
import { diaryChapters } from "@/engine/diary";
import { defaultCursor } from "@/engine/reading";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "./ParchmentDialog";

export function Journal({
  onClose,
  onOpenScene,
  returnFocus,
}: {
  onClose: () => void;
  onOpenScene: (sceneId: string) => void;
  returnFocus: HTMLElement | null;
}) {
  const { state } = useGame();
  const chapters = diaryChapters(state);

  return (
    <ParchmentDialog
      open
      onClose={onClose}
      returnFocus={returnFocus}
      title={UI.journal}
    >
      {chapters.length === 0 ? (
        <p className="diary-empty">{UI.emptyJournal}</p>
      ) : (
        <div className="diary">
          {chapters.map((chapter) => (
            <section key={chapter.id} className="diary-chapter">
              <h3 className="diary-chapter-title">{chapter.title}</h3>
              <ol className="diary-entries">
                {chapter.entries.map((entry) => (
                  <li key={`${entry.sceneId}:${entry.choiceId}`} className="diary-entry">
                    <button
                      type="button"
                      className="diary-entry-btn"
                      onClick={() => {
                        onOpenScene(defaultCursor(entry.sceneId).sceneId);
                        onClose();
                      }}
                    >
                      <span className="diary-entry-title">
                        {entry.fork ? (
                          <span className="diary-fork">{UI.diaryFork}</span>
                        ) : null}
                        {entry.title}
                      </span>
                      <span className="diary-entry-summary">{entry.summary}</span>
                    </button>
                    {entry.untaken.length > 0 ? (
                      <ul className="diary-untaken">
                        {entry.untaken.map((path) => (
                          <li key={path.label}>{path.label}</li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </ParchmentDialog>
  );
}
