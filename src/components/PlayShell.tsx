import { useEffect, useState } from "react";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { Backpack } from "./Backpack";
import { BookView } from "./book/BookView";
import { Journal } from "./book/Journal";

export function PlayShell() {
  const { presentation, setFontScale, setCursor, toStart } = useGame();
  const [packOpen, setPackOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPackOpen(false);
        setJournalOpen(false);
        setTypeOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="book-shell">
      <header className="book-toolbar">
        <button type="button" className="book-toolbar-btn" onClick={toStart}>
          <span aria-hidden="true">📖</span>
          <span>{UI.title}</span>
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="book-toolbar-btn"
            onClick={() => setJournalOpen(true)}
          >
            <span aria-hidden="true">☰</span>
            <span className="book-toolbar-label">{UI.journal}</span>
          </button>
          <button
            type="button"
            className="book-toolbar-btn"
            onClick={() => setPackOpen(true)}
          >
            <span aria-hidden="true">👜</span>
            <span className="book-toolbar-label">{UI.backpack}</span>
          </button>
          <div className="relative">
            <button
              type="button"
              className="book-toolbar-btn"
              aria-label={UI.typeSize}
              aria-expanded={typeOpen}
              onClick={() => setTypeOpen((open) => !open)}
            >
              Аа
            </button>
            {typeOpen ? (
              <div
                className="absolute right-0 top-full z-20 mt-1 min-w-40 rounded-lg border border-line bg-panel p-2"
                role="dialog"
                aria-label={UI.typeSize}
              >
                {(
                  [
                    [90, UI.typeSmall],
                    [100, UI.typeMedium],
                    [118, UI.typeLarge],
                  ] as const
                ).map(([scale, label]) => (
                  <button
                    key={scale}
                    type="button"
                    className="book-toolbar-btn w-full justify-start"
                    aria-pressed={presentation.fontScale === scale}
                    onClick={() => {
                      setFontScale(scale);
                      setTypeOpen(false);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </header>
      <BookView />
      {packOpen ? <Backpack onClose={() => setPackOpen(false)} /> : null}
      {journalOpen ? (
        <Journal
          onClose={() => setJournalOpen(false)}
          onOpenScene={(sceneId) => setCursor(sceneId, "start", 0)}
        />
      ) : null}
    </div>
  );
}
