import { UI } from "@/content/ui";
import { START_SCENE_ID } from "@/content/scenes";
import { diaryChapters } from "@/engine/diary";
import { defaultCursor } from "@/engine/reading";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "./ParchmentDialog";
import { CheckIcon } from "./UiIcons";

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
      className="journal-dialog"
    >
      {chapters.length === 0 ? (
        <p className="diary-empty">{UI.emptyJournal}</p>
      ) : (
        <div className="diary">
          {chapters.map((chapter) => (
            <section key={chapter.id} className="diary-chapter">
              {chapters.length > 1 && chapter.id !== START_SCENE_ID ? (
                <h3 className="diary-chapter-title">{chapter.title}</h3>
              ) : null}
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
                        {entry.fork && entry.title ? (
                          <span className="diary-fork">{UI.diaryFork}</span>
                        ) : null}
                        {entry.title || UI.diaryFork}
                      </span>
                    </button>
                    <ul className="diary-paths" role="list">
                      {entry.paths.map((path) => (
                        <li key={path.id} className={path.chosen ? "diary-path-chosen" : undefined}>
                          <span className="diary-path-marker" aria-hidden="true">
                            {path.chosen ? <CheckIcon /> : "•"}
                          </span>
                          <span>
                            {path.chosen ? <span className="sr-only">Избрано: </span> : null}
                            {path.label}
                          </span>
                        </li>
                      ))}
                    </ul>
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
