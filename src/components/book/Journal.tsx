import { useId, useState, type KeyboardEvent } from "react";
import { buildRecap } from "@/engine/recap";
import { visiblePeople, visibleSigns } from "@/content/signs";
import { UI } from "@/content/ui";
import { START_SCENE_ID } from "@/content/scenes";
import { journalProgress } from "@/engine/journalProgress";
import type { GameState } from "@/engine/types";
import { diaryChapters } from "@/engine/diary";
import { defaultCursor } from "@/engine/reading";
import { useGame } from "@/game/GameProvider";
import { ParchmentDialog } from "./ParchmentDialog";
import { CheckIcon } from "./UiIcons";
import { Journey } from "./Journey";

const sections = ["recap", "clues", "people", "journey"] as const;
type Section = (typeof sections)[number];

export function Journal({
  readCount,
  onClose,
  onOpenScene,
  returnFocus,
}: {
  readCount: number;
  onClose: () => void;
  onOpenScene: (sceneId: string) => void;
  returnFocus: HTMLElement | null;
}) {
  const { state: game } = useGame();
  const state = journalProgress(game, readCount);
  const [section, setSection] = useState<Section>("recap");
  const id = useId();
  const notes = section === "people" ? visiblePeople(state) : section === "clues" ? visibleSigns(state) : [];

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = sections.length;
    const target = {
      ArrowLeft: (index + count - 1) % count,
      ArrowRight: (index + 1) % count,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setSection(sections[target]!);
    event.currentTarget.parentElement?.querySelectorAll("button")[target]?.focus();
  }

  return (
    <ParchmentDialog
      open
      onClose={onClose}
      returnFocus={returnFocus}
      title={UI.journal}
      className="journal-dialog"
    >
      <div role="tablist" aria-label={UI.journal} className="journal-tabs">
        {sections.map((key, index) => (
          <button
            key={key}
            id={id + key}
            type="button"
            role="tab"
            aria-selected={section === key}
            aria-controls={id + "-panel"}
            tabIndex={section === key ? 0 : -1}
            onKeyDown={(event) => navigate(event, index)}
            onClick={() => setSection(key)}
          >
            {UI[key]}
          </button>
        ))}
      </div>
      <div
        key={section}
        id={id + "-panel"}
        className="journal-panel"
        role="tabpanel"
        aria-labelledby={id + section}
        tabIndex={0}
      >
        {section === "recap" ? (
          <Story progress={state} onOpen={(sceneId) => { onOpenScene(sceneId); onClose(); }} />
        ) : section === "journey" ? (
          <Journey state={game} readCount={readCount} />
        ) : notes.length ? (
          <dl className="journal-notes">
            {notes.map(({ id, label, note }) => (
              <div key={id}><dt>{label}</dt><dd>{note}</dd></div>
            ))}
          </dl>
        ) : (
          <p className="diary-empty">{section === "people" ? UI.emptyPeople : UI.emptyClues}</p>
        )}
      </div>
    </ParchmentDialog>
  );
}

function Story({ progress, onOpen }: { progress: GameState; onOpen: (sceneId: string) => void }) {
  const { state } = useGame();
  const chapters = diaryChapters(state);
  const paragraphs = buildRecap(progress);
  return (
    <>
      {paragraphs.length ? (
        <div className="journal-story">
          {paragraphs.map((text) => <p key={text}>{text}</p>)}
        </div>
      ) : <p className="diary-empty">{UI.emptyRecap}</p>}
      {chapters.length > 0 && (
        <div className="diary">
          <h3 className="diary-chapter-title">{UI.decisions}</h3>
          {chapters.map((chapter) => (
            <section key={chapter.id} className="diary-chapter">
              {/* A chapter named like its first decision is said once, by the decision itself. */}
              {chapters.length > 1 && chapter.id !== START_SCENE_ID && chapter.title && chapter.title !== chapter.entries[0]?.title ? (
                <h3 className="diary-chapter-title">{chapter.title}</h3>
              ) : null}
              <ol className="diary-entries">
                {chapter.entries.map((entry) => (
                  <li key={`${entry.sceneId}:${entry.choiceId}`} className="diary-entry">
                    <button
                      type="button"
                      className="diary-entry-btn"
                      onClick={() => {
                        onOpen(defaultCursor(entry.sceneId).sceneId);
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
    </>
  );
}
