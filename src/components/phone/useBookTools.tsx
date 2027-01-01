import { useEffect, useRef, useState, type ReactNode } from "react";
import { getAudio } from "@/audio/audio";
import type { WorldId } from "@/content/world";
import { UI } from "@/content/ui";
import { collectDeeds } from "@/engine/collection";
import { journalProgress } from "@/engine/journalProgress";
import { useGame } from "@/game/GameProvider";
import { Backpack } from "@/components/Backpack";
import { Journal } from "@/components/book/Journal";
import { CupIcon, GalleryIcon, JournalIcon, MapIcon, MenuIcon, PackIcon } from "@/components/book/UiIcons";
import { Deeds, Gallery } from "./Gallery";
import { MapSheet } from "./MapScenes";
import { PhoneMenu } from "./PhoneMenu";

/** The row of buttons over the book, the same in the story and on its last page, and what they open. */
export function useBookTools({ readCount, whole, onOpenScene }: {
  /** How many scenes have been read. */
  readCount: number;
  /** After the end: the places of this reading, on the whole land. */
  whole?: readonly WorldId[];
  onOpenScene: (sceneId: string) => void;
}): { tools: ReactNode; sheets: ReactNode; markJournal: () => void } {
  const { state } = useGame();
  const [menuOpen, setMenuOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [deedsOpen, setDeedsOpen] = useState(false);
  const [deedsFresh, setDeedsFresh] = useState(false);
  const galleryButton = useRef<HTMLButtonElement>(null);
  const deedsButton = useRef<HTMLButtonElement>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [packOpen, setPackOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const journalButton = useRef<HTMLButtonElement>(null);
  const [journalFresh, setJournalFresh] = useState(false);
  const packButton = useRef<HTMLButtonElement>(null);

  // Only what has been read counts: the story knows its next pages before the reader does.
  useEffect(() => {
    if (readCount > 0 && collectDeeds(journalProgress(state, readCount))) setDeedsFresh(true);
  }, [state, readCount]);

  useEffect(() => {
    const audio = getAudio();
    const unlock = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".sound-anchor")) return;
      audio.unlock();
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control = target.closest(
        "button, [role='button'], [role='menuitem'], [role='menuitemradio']",
      );
      if (!(control instanceof HTMLElement)) return;
      if (control.matches(":disabled, [aria-disabled='true'], [data-quiet]")) return;
      audio.playEffect("choiceClick");
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("click", onClick, true);
    };
  }, []);

  const tools = (
    <>
      <button type="button" className="phone-bar-btn" aria-label={UI.map} onClick={() => setMapOpen(true)}>
        <MapIcon />
      </button>
      <button
        ref={journalButton}
        type="button"
        className="phone-bar-btn"
        aria-label={journalFresh ? `${UI.journal}. ${UI.diaryNew}` : UI.journal}
        onClick={() => {
          setJournalFresh(false);
          setJournalOpen(true);
        }}
      >
        <JournalIcon />
        {journalFresh ? (
          <span className="journal-dot" aria-hidden="true" />
        ) : null}
      </button>
      <button
        ref={packButton}
        type="button"
        className="phone-bar-btn"
        aria-label={UI.backpack}
        onClick={() => setPackOpen(true)}
      >
        <PackIcon />
      </button>
      <button ref={galleryButton} type="button" className="phone-bar-btn" aria-label={UI.gallery} onClick={() => setGalleryOpen(true)}>
        <GalleryIcon />
      </button>
      <button ref={deedsButton} type="button" className="phone-bar-btn" aria-label={deedsFresh ? `${UI.deeds}. ${UI.newDeed}` : UI.deeds}
        onClick={() => { setDeedsFresh(false); setDeedsOpen(true); }}>
        <CupIcon />
        {deedsFresh ? <span className="journal-dot" aria-hidden="true" /> : null}
      </button>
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
  );

  const sheets = (
    <>
      {packOpen ? (
        <Backpack onClose={() => setPackOpen(false)} returnFocus={packButton.current} />
      ) : null}
      {journalOpen ? (
        <Journal
          readCount={readCount}
          onClose={() => setJournalOpen(false)}
          onOpenScene={onOpenScene}
          returnFocus={journalButton.current}
        />
      ) : null}
      {mapOpen ? <MapSheet whole={whole} onClose={() => setMapOpen(false)} /> : null}
      {galleryOpen ? <Gallery onClose={() => setGalleryOpen(false)} returnFocus={galleryButton.current} /> : null}
      {deedsOpen ? <Deeds onClose={() => setDeedsOpen(false)} returnFocus={deedsButton.current} /> : null}
      {menuOpen ? (
        <PhoneMenu onClose={() => setMenuOpen(false)} returnFocus={menuButton.current} />
      ) : null}
    </>
  );

  return { tools, sheets, markJournal: () => setJournalFresh(true) };
}
