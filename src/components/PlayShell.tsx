import { useEffect, useRef, useState } from "react";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { Backpack } from "./Backpack";
import { BookView } from "./book/BookView";
import { Journal } from "./book/Journal";
import { BookIcon, CheckIcon, JournalIcon, PackIcon } from "./book/UiIcons";
import { DiaryStamp } from "./book/DiaryStamp";

const TYPE_SIZES = [
  [90, UI.typeSmall],
  [100, UI.typeMedium],
  [118, UI.typeLarge],
] as const;

export function PlayShell() {
  const { presentation, setFontScale, setCursor, toStart } = useGame();
  const [packOpen, setPackOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);
  const journalButton = useRef<HTMLButtonElement>(null);
  const [journalFresh, setJournalFresh] = useState(false);
  const [stamp, setStamp] = useState<{
    from: DOMRect;
    to: DOMRect;
  } | null>(null);
  const packButton = useRef<HTMLButtonElement>(null);
  const typeButton = useRef<HTMLButtonElement>(null);
  const typeMenu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!typeOpen) return;
    const items = () =>
      [...typeMenu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []];
    const selected = items().find((item) => item.getAttribute("aria-checked") === "true");
    (selected ?? items()[0])?.focus();

    function onKey(event: KeyboardEvent) {
      const list = items();
      const index = list.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        event.stopPropagation();
        const step = event.key === "ArrowDown" ? 1 : -1;
        const next = list[(index + step + list.length) % list.length];
        next?.focus();
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setTypeOpen(false);
        typeButton.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [typeOpen]);

  return (
    <div className="book-shell">
      <header className="book-toolbar">
        <button type="button" className="book-toolbar-btn" onClick={toStart}>
          <BookIcon />
          <span>{UI.title}</span>
        </button>
        <div className="book-toolbar-tools">
          <button
            ref={journalButton}
            type="button"
            className="book-toolbar-btn"
            onClick={() => {
              setJournalFresh(false);
              setStamp(null);
              setJournalOpen(true);
            }}
          >
            <JournalIcon />
            <span className="book-toolbar-label">{UI.journal}</span>
            {journalFresh ? (
              <span className="journal-dot">
                <span className="sr-only">{UI.diaryNew}</span>
              </span>
            ) : null}
          </button>
          <button
            ref={packButton}
            type="button"
            className="book-toolbar-btn"
            onClick={() => setPackOpen(true)}
          >
            <PackIcon />
            <span className="book-toolbar-label">{UI.backpack}</span>
          </button>
          <div className="type-anchor">
            <button
              ref={typeButton}
              type="button"
              className="book-toolbar-btn"
              aria-label={UI.typeSize}
              aria-haspopup="menu"
              aria-expanded={typeOpen}
              aria-controls="type-menu"
              onClick={() => setTypeOpen((open) => !open)}
            >
              Аа
            </button>
            {typeOpen ? (
              <div
                ref={typeMenu}
                id="type-menu"
                className="type-menu"
                role="menu"
                aria-label={UI.typeSize}
              >
                {TYPE_SIZES.map(([scale, label]) => {
                  const current = presentation.fontScale === scale;
                  return (
                    <button
                      key={scale}
                      type="button"
                      role="menuitemradio"
                      aria-checked={current}
                      className="type-option"
                      onClick={() => {
                        setFontScale(scale);
                        setTypeOpen(false);
                        typeButton.current?.focus();
                      }}
                    >
                      <span className="type-check">{current ? <CheckIcon /> : null}</span>
                      {label}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      </header>
      <BookView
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
    </div>
  );
}
