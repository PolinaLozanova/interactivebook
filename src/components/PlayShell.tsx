import { useEffect, useRef, useState, type CSSProperties } from "react";
import { getAudio } from "@/audio/audio";
import { UI } from "@/content/ui";
import { useGame } from "@/game/GameProvider";
import { Backpack } from "./Backpack";
import { BookView } from "./book/BookView";
import { Journal } from "./book/Journal";
import { BookToolbar } from "./book/BookToolbar";
import { NewGamePanel } from "./NewGamePanel";
import { PhoneMenu } from "./phone/PhoneMenu";
import { usePhone } from "./phone/usePhone";
import { JournalIcon, MenuIcon, PackIcon } from "./book/UiIcons";
import { DiaryStamp } from "./book/DiaryStamp";

export function PlayShell() {
  const { presentation, setCursor } = useGame();
  const phone = usePhone();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [packOpen, setPackOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const journalButton = useRef<HTMLButtonElement>(null);
  const [journalFresh, setJournalFresh] = useState(false);
  const [stamp, setStamp] = useState<{
    from: DOMRect;
    to: DOMRect;
  } | null>(null);
  const packButton = useRef<HTMLButtonElement>(null);
  const [readCount, setReadCount] = useState(0);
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

  const buttonClass = phone ? "phone-bar-btn" : "book-toolbar-btn";
  const tools = (
    <>
      <button
        ref={journalButton}
        type="button"
        className={buttonClass}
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
        className={buttonClass}
        aria-label={UI.backpack}
        onClick={() => setPackOpen(true)}
      >
        <PackIcon />
        <span className="book-toolbar-label">{UI.backpack}</span>
      </button>
    </>
  );

  return (
    <div className="book-shell" style={{ "--book-scale": presentation.fontScale / 100 } as CSSProperties}>
      <div className="desk-scene" aria-hidden="true">
        <div className="desk-scene-photo" />
        <div className="desk-scene-veil" />
      </div>
      {phone ? null : <BookToolbar firstSpread={firstSpread}>{tools}</BookToolbar>}
      <BookView
        tools={phone ? (
          <>
            {tools}
            <button
              ref={menuButton}
              type="button"
              className="phone-bar-btn"
              aria-label={UI.phoneMenu}
              onClick={() => setMenuOpen(true)}
            >
              <MenuIcon />
            </button>
          </>
        ) : undefined}
        onSpreadIndex={(index, count) => {
          setFirstSpread(index === 0);
          setReadCount((previous) => Math.max(previous, count));
        }}
        onChoiceCommitted={(origin) => {
          const target = journalButton.current?.getBoundingClientRect();
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          // On a phone the page turns at once; the dot on the diary says enough.
          if (!target || reduce || phone) {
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
          readCount={readCount}
          onClose={() => setJournalOpen(false)}
          onOpenScene={(sceneId) => setCursor(sceneId, "start", 0)}
          returnFocus={journalButton.current}
        />
      ) : null}
      {menuOpen && phone ? (
        <PhoneMenu onClose={() => setMenuOpen(false)} returnFocus={menuButton.current} />
      ) : null}
      <NewGamePanel sound={false} />
    </div>
  );
}
