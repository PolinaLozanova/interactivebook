import { useEffect, useRef, useState, type CSSProperties } from "react";
import { getAudio } from "@/audio/audio";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { Backpack } from "./Backpack";
import { BookView } from "./book/BookView";
import { Journal } from "./book/Journal";
import { BookToolbar } from "./book/BookToolbar";
import { NewGamePanel } from "./NewGamePanel";
import { JournalIcon, PackIcon, RecapIcon, SignsIcon } from "./book/UiIcons";
import { DiaryStamp } from "./book/DiaryStamp";
import { RecapDialog } from "./book/RecapDialog";
import { SignsDialog } from "./book/SignsDialog";

export function PlayShell() {
  const { state, presentation, setCursor } = useGame();
  const [packOpen, setPackOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(() => state.decisions.length > 0);
  const [signsOpen, setSignsOpen] = useState(false);
  const journalButton = useRef<HTMLButtonElement>(null);
  const recapButton = useRef<HTMLButtonElement>(null);
  const signsButton = useRef<HTMLButtonElement>(null);
  const [journalFresh, setJournalFresh] = useState(false);
  const [stamp, setStamp] = useState<{
    from: DOMRect;
    to: DOMRect;
  } | null>(null);
  const packButton = useRef<HTMLButtonElement>(null);
  const [firstSpread, setFirstSpread] = useState(false);

  useEffect(() => {
    const audio = getAudio();
    const unlock = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".sound-anchor")) return;
      audio.unlock();
    };
    const onVisible = () => audio.setVisible(document.visibilityState !== "hidden");
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control = target.closest(
        "button, [role='button'], [role='menuitem'], [role='menuitemradio']",
      );
      if (!(control instanceof HTMLElement)) return;
      if (control.matches(":disabled, [aria-disabled='true']")) return;
      audio.playEffect("choiceClick");
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    window.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onVisible);
    onVisible();
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return (
    <div className="book-shell" style={{ "--book-scale": presentation.fontScale / 100 } as CSSProperties}>
      <div className="desk-scene" aria-hidden="true">
        <div className="desk-scene-photo" />
        <div className="desk-scene-veil" />
      </div>
      <BookToolbar firstSpread={firstSpread}>
        <button
          ref={recapButton}
          type="button"
          className="book-toolbar-btn"
          aria-label={UI.recap}
          onClick={() => {
            setStamp(null);
            setRecapOpen(true);
          }}
        >
          <RecapIcon />
          <span className="book-toolbar-label">{UI.recap}</span>
        </button>
        <button
          ref={signsButton}
          type="button"
          className="book-toolbar-btn"
          aria-label={UI.signs}
          onClick={() => {
            setStamp(null);
            setSignsOpen(true);
          }}
        >
          <SignsIcon />
          <span className="book-toolbar-label">{UI.signs}</span>
        </button>
        <button
          ref={journalButton}
          type="button"
          className="book-toolbar-btn"
          aria-label={journalFresh ? `${UI.journal}. ${UI.diaryNew}` : UI.journal}
          onClick={() => {
            setJournalFresh(false);
            setStamp(null);
            setJournalOpen(true);
          }}
        >
          <JournalIcon />
          <span className="book-toolbar-label">{UI.journal}</span>
          {journalFresh ? (
            <span className="journal-dot" aria-hidden="true" />
          ) : null}
        </button>
        <button
          ref={packButton}
          type="button"
          className="book-toolbar-btn"
          aria-label={UI.backpack}
          onClick={() => setPackOpen(true)}
        >
          <PackIcon />
          <span className="book-toolbar-label">{UI.backpack}</span>
        </button>
      </BookToolbar>
      <BookView
        onSpreadIndex={(index) => setFirstSpread(index === 0)}
        onChoiceCommitted={(origin) => {
          const target = journalButton.current?.getBoundingClientRect();
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          if (!target || reduce) {
            setJournalFresh(true);
            return;
          }
          setStamp({ from: origin.getBoundingClientRect(), to: target });
        }}
      />
      {stamp ? (
        <DiaryStamp
          from={stamp.from}
          to={stamp.to}
          onDone={() => {
            setStamp(null);
            setJournalFresh(true);
          }}
        />
      ) : null}
      {packOpen ? (
        <Backpack onClose={() => setPackOpen(false)} returnFocus={packButton.current} />
      ) : null}
      {journalOpen ? (
        <Journal
          onClose={() => setJournalOpen(false)}
          onOpenScene={(sceneId) => setCursor(sceneId, "start", 0)}
          returnFocus={journalButton.current}
        />
      ) : null}
      {recapOpen ? (
        <RecapDialog onClose={() => setRecapOpen(false)} returnFocus={recapButton.current} />
      ) : null}
      {signsOpen ? (
        <SignsDialog onClose={() => setSignsOpen(false)} returnFocus={signsButton.current} />
      ) : null}
      <NewGamePanel sound={false} />
    </div>
  );
}
