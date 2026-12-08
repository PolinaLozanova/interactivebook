import { useEffect, useRef, useState } from "react";
import { getAudio } from "@/audio/audio";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { Backpack } from "./Backpack";
import { BookView } from "./book/BookView";
import { Journal } from "./book/Journal";
import { SoundControl } from "./book/SoundControl";
import { BookIcon, CaretIcon, CheckIcon, JournalIcon, PackIcon } from "./book/UiIcons";
import { DiaryStamp } from "./book/DiaryStamp";

const TYPE_SIZES = [
  [90, UI.typeSmall],
  [100, UI.typeMedium],
  [118, UI.typeLarge],
] as const;

export function PlayShell() {
  const { presentation, setFontScale, setCursor, toStart, askNewGame, confirmNew, cancelNew } =
    useGame();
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
  const typeAnchor = useRef<HTMLDivElement>(null);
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

    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (typeAnchor.current?.contains(target)) return;
      setTypeOpen(false);
    }

    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [typeOpen]);

  return (
    <div className="book-shell">
      <div className="desk-scene" aria-hidden="true">
        <div className="desk-scene-photo" />
        <div className="desk-scene-veil" />
      </div>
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
          <SoundControl
            firstSpread={firstSpread}
            forceClose={typeOpen}
            onBeforeOpen={() => setTypeOpen(false)}
          />
          <div className="type-anchor" ref={typeAnchor}>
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
              <CaretIcon />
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
      {askNewGame ? (
        <div className="combat-overlay start-confirm-overlay">
          <div
            className="ui-dialog w-full max-w-md rounded-xl border border-line bg-panel p-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-new-play"
          >
            <p id="confirm-new-play" className="font-serif text-lg text-paper">
              {UI.confirmNew}
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={confirmNew}
                className="min-h-12 flex-1 cursor-pointer rounded-lg bg-bronze px-3 py-2 font-semibold text-ink"
              >
                {UI.confirmYes}
              </button>
              <button
                type="button"
                onClick={cancelNew}
                className="min-h-12 flex-1 cursor-pointer rounded-lg border border-line px-3 py-2 font-semibold text-paper"
              >
                {UI.confirmNo}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
