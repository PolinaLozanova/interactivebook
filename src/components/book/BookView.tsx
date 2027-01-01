import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { bookWaitHint, UI } from "@/content/ui";
import { indexForCursor, type Page } from "@/engine/pages";
import { SCENE_BY_ID } from "@/content/scenes";
import { encounterIsResolved } from "@/content/combat";
import {
  cursorAfterPreCombatRoll,
  cursorAfterCombat,
} from "@/engine/encounter";
import { reduce } from "@/engine/game";
import type { GameState } from "@/engine/types";
import {
  buildStream,
  isBookEnding,
  canUnlockForward,
  cursorAfterFork,
  cursorFromBlock,
  defaultCursor,
} from "@/engine/reading";
import { choiceWillCommit } from "@/engine/diary";
import { STORY_CHECK_CHOICE, storyCheckResult } from "@/engine/transitions";
import { getAudio } from "@/audio/audio";
import { FIRST_PICTURE, filmScale, pictureAfterFall, scenePictures } from "@/content/film";
import { beatLine, beatPages, beatPictures, beatRoom } from "@/engine/beats";
import { useGame } from "@/game/GameProvider";
import { EquipmentDialog } from "@/components/equipment/EquipmentDialog";
import { arrivalOn, placesUpTo, rememberPlaces } from "@/engine/atlas";
import { arrivalCues, type WorldId } from "@/content/world";
import { episodeOn, type EpisodeCard as Episode } from "@/engine/episodes";
import { EpisodeCard } from "@/components/phone/EpisodeCard";
import { MapArrival } from "@/components/phone/MapScenes";
import { FilmCheck } from "@/components/phone/FilmCheck";
import { FilmFight } from "@/components/phone/FilmFight";
import { FilmPage } from "@/components/phone/FilmPage";
import { PhoneReader } from "@/components/phone/PhoneReader";
import { BACK_LEVEL } from "@/components/phone/backStack";
import { useBack } from "@/components/phone/useBack";

/** Letters of the phone story in pixels, before the reader's own size. */
const FILM_LETTER = 20.5;

export function BookView({
  onChoiceCommitted,
  onRead,
  tools,
}: {
  onChoiceCommitted?: () => void;
  onRead?: (readCount: number) => void;
  /** The buttons of the bar over the page. */
  tools?: ReactNode;
}) {
  const { state, presentation, dispatch, setCursor, toStart, openFinale, castRevision } = useGame();
  const stream = useMemo(() => buildStream(state), [state, castRevision]);
  const stageRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [index, setIndex] = useState(0);
  const [combatOpen, setCombatOpen] = useState(false);
  const [storyCheck, setStoryCheck] = useState<{ sceneId: string; picture?: string } | null>(null);
  const [packOpen, setPackOpen] = useState(false);
  const packFocus = useRef<HTMLElement | null>(null);
  const seenPreCombatRoll = useRef(
    state.encounter?.derenRoll != null ? `${state.encounter.id}:${state.encounter.derenRoll}` : "",
  );

  // The story goes by in beats. Their length follows the screen and the letters.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const cut = () => {
      const letter = FILM_LETTER * filmScale(presentation.fontScale);
      const next = beatPages(
        stream,
        beatRoom(stage.clientWidth, stage.clientHeight, letter),
        (sceneId) => [...scenePictures(sceneId).cues, ...arrivalCues(sceneId)],
        beatLine(stage.clientWidth, letter),
      );
      setPages(next);
      setIndex(indexForCursor(next, presentation.cursor.sceneId, presentation.cursor.blockId, presentation.cursor.word));
    };
    cut();
    const observer = new ResizeObserver(cut);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [stream, presentation.cursor, presentation.fontScale]);
  const pictures = useMemo(
    () => beatPictures(pages, scenePictures, FIRST_PICTURE).map((name, at) =>
      // Before the fall, at the gate, the clasp is still whole.
      pages[at]?.blocks[0]?.sceneId === "prologue" ? name : pictureAfterFall(name, state.flags)),
    [pages, state.flags],
  );

  useLayoutEffect(() => {
    const encounter = state.encounter;
    if (!encounter || encounter.derenRoll == null || encounter.combatStarted) {
      return;
    }
    const key = `${encounter.id}:${encounter.derenRoll}`;
    if (seenPreCombatRoll.current === key) return;
    seenPreCombatRoll.current = key;
    const cursor = cursorAfterPreCombatRoll(state);
    if (cursor) setCursor(cursor.sceneId, cursor.blockId, cursor.word);
  }, [state, setCursor]);

  const snapped = Math.min(Math.max(index, 0), Math.max(pages.length - 1, 0));
  const current = pages[snapped];
  const atStart = snapped <= 0;
  const ready = pages.length > 0;
  const visibleEnd = current?.blocks.at(-1);
  const visibleEndScene = visibleEnd?.sceneId;
  const visibleEndBlock = visibleEnd && cursorFromBlock(visibleEnd, 0).blockId;
  useEffect(() => {
    if (storyCheck || !visibleEndScene || !visibleEndBlock) return;
    dispatch({
      type: "readingProgress",
      sceneId: visibleEndScene,
      blockId: visibleEndBlock,
    });
  }, [dispatch, storyCheck, visibleEndScene, visibleEndBlock]);
  const atEnd = ready && snapped >= pages.length - 1;
  const canUnlock = canUnlockForward(state);
  const nextDisabled = !ready || (atEnd && !canUnlock);
  const shows = (kind: Page["blocks"][number]["kind"]) => Boolean(current?.blocks.some((block) => block.kind === kind));
  const combatPending = Boolean(state.encounter && !encounterIsResolved(state.encounter) && shows("encounter"));
  const rollPending = Boolean(SCENE_BY_ID[state.sceneId]?.check);
  const waitHint = bookWaitHint({
    nextDisabled,
    combatPending,
    rollPending,
    hasChoices: shows("choices"),
    hasEquipment: shows("equipment") && !state.equipmentConfirmed,
  });

  function remember(pageIndex: number) {
    const block = pages[pageIndex]?.blocks[0];
    if (!block) return;
    const word =
      block.kind === "paragraph" ? (block.wordOffset ?? 0) : 0;
    const cursor = cursorFromBlock(block, word);
    setCursor(cursor.sceneId, cursor.blockId, cursor.word);
  }

  function goNext(fromButton: unknown = false) {
    const heard = Boolean(fromButton);
    if (!atEnd) {
      const next = snapped + 1;
      if (!heard) getAudio().playEffect("pageTurn");
      setIndex(next);
      remember(next);
      return;
    }
    if (!canUnlock) return;
    if (!heard) getAudio().playEffect("pageTurn");
    const destination = SCENE_BY_ID[state.sceneId]?.continueTo;
    const alreadyShown = Boolean(
      destination &&
        pages.some((page) =>
          page.blocks.some((block) => block.sceneId === destination),
        ),
    );
    dispatch({ type: "advance" });
    if (destination && !alreadyShown) {
      const cursor = defaultCursor(destination);
      setCursor(cursor.sceneId, cursor.blockId, cursor.word);
    }
  }

  function goPrev(fromButton: unknown = false) {
    const prev = Math.max(0, snapped - 1);
    if (prev === snapped) return;
    if (!fromButton) getAudio().playEffect("pageTurn");
    setIndex(prev);
    remember(prev);
  }

  function rollStoryCheck() {
    if (!storyCheck || state.sceneId !== storyCheck.sceneId) return;
    const sample = Math.random();
    const action = { type: "storyCheck" as const, sceneId: storyCheck.sceneId, random: () => sample };
    const next = reduce(state, action);
    const destination = next.visited[state.visited.length];
    if (!destination) return;
    dispatch(action);
    setCursor(destination, "p:0", 0);
  }

  function onChoose(choiceId: string) {
    if (choiceId === STORY_CHECK_CHOICE) {
      setStoryCheck({ sceneId: state.sceneId, picture: pictures[snapped] });
      return;
    }
    if (!choiceWillCommit(state, choiceId)) return;
    onChoiceCommitted?.();
    // After a small answer the story goes on at once.
    const micro = SCENE_BY_ID[state.sceneId]?.choices?.find((choice) => choice.id === choiceId)?.to;
    const cursor = cursorAfterFork(state.sceneId, choiceId) ??
      (micro && micro !== state.sceneId ? defaultCursor(micro) : null);
    dispatch({ type: "choose", choiceId });
    if (cursor) setCursor(cursor.sceneId, cursor.blockId, cursor.word);
  }

  function onOpenCombat() {
    if (!state.encounter || state.encounter.aftermathRevealed) return;
    if (encounterIsResolved(state.encounter)) return;
    setCombatOpen(true);
  }

  // A reload can land between the last blow and "Обратно към историята". The
  // page has no button for that moment, so the result opens again by itself.
  const resultWaiting = Boolean(
    state.encounter &&
      encounterIsResolved(state.encounter) &&
      !state.encounter.aftermathRevealed,
  );
  useEffect(() => {
    if (resultWaiting) setCombatOpen(true);
  }, [resultWaiting]);

  function resumeAfterCombat() {
    let next = state;
    if (state.encounter && !state.encounter.aftermathRevealed) {
        next = reduce(state, { type: "encounterReveal" });
      dispatch({ type: "encounterReveal" });
    }
    const cursor = cursorAfterCombat(state, next);
    if (cursor) {
      setCursor(cursor.sceneId, cursor.blockId, cursor.word);
    }
    setCombatOpen(false);
  }

  function retreatFromCombat() {
    const next = reduce(state, { type: "encounterRetreat" });
    dispatch({ type: "encounterRetreat" });
    const cursor = cursorAfterCombat(state, next);
    if (cursor) setCursor(cursor.sceneId, cursor.blockId, cursor.word);
    setCombatOpen(false);
  }

  function onOpenEquipment(origin: HTMLElement) {
    packFocus.current = origin;
    setPackOpen(true);
  }

  // The map opens where the story has been. A place reached for the first time is shown at once.
  const [arrival, setArrival] = useState<{ place: WorldId; before: WorldId[] } | null>(null);
  // A new part opens with its name; then comes the map, if the part is also a new place.
  const [episode, setEpisode] = useState<Episode | null>(null);
  const reached = useRef<{ index: number; count: number } | null>(null);
  // Before the paint, so that nothing of the new part shows ahead of its name.
  useLayoutEffect(() => {
    if (!ready) return;
    const last = reached.current;
    const fresh = last !== null && snapped === last.index + 1 && pages.length >= last.count;
    const far = last && pages.length >= last.count ? Math.max(last.index, snapped) : snapped;
    const place = fresh || (last !== null && snapped > last.index) ? arrivalOn(pages[snapped], pages[snapped - 1]) : null;
    const opens = last ? snapped > last.index : snapped === 0 && state.visited.length === 1;
    if (opens) {
      const card = episodeOn(state.visited, pages[snapped], pages[snapped - 1]);
      if (card) setEpisode(card);
    }
    const before = placesUpTo(pages, snapped - 1);
    if (place && !before.includes(place) && place !== "fortress") setArrival({ place, before });
    rememberPlaces(placesUpTo(pages, far));
    reached.current = { index: far, count: pages.length };
  }, [ready, pages, snapped, state.visited]);

  const navRef = useRef({ goNext, goPrev });
  navRef.current = { goNext, goPrev };
  const readReport = useRef(onRead);
  readReport.current = onRead;

  useEffect(() => {
    if (!ready) return;
    const scene = visibleEndScene;
    const block = visibleEndBlock;
    if (!scene || !block) return;
    // Automatic transitions may already have loaded several unread scenes.
    const last = stream.filter((item) => item.sceneId === scene && item.kind === "paragraph").at(-1);
    const complete = !last || !block.startsWith("p:") || cursorFromBlock(last).blockId === block;
    const count = state.visited.indexOf(scene) + Number(complete);
    readReport.current?.(count);
  }, [state.visited, ready, snapped, visibleEndScene, visibleEndBlock, stream]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "input, textarea, [role='dialog'], [role='menu'], [data-qty], select",
        )
      ) {
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        navRef.current.goNext();
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        navRef.current.goPrev();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Back turns a page; from the first page it leaves for the cover. The place is saved either way.
  useBack(true, () => {
    if (atStart) toStart();
    else goPrev();
  }, BACK_LEVEL.page);

  const closing = (page: Page) => (
    isBookEnding(state) && page === pages.at(-1) && !pageIsPast(page, state.sceneId) ? (
      <button type="button" className="choice-btn mt-6 is-primary" onClick={openFinale}>
        {UI.toEnding}
      </button>
    ) : page.blocks[0]?.kind === "unwritten" ? (
      <button type="button" className="choice-btn mt-6 is-primary" onClick={toStart}>
        {UI.backToMenu}
      </button>
    ) : null
  );

  return (
    <div className="phone-stage">
        <PhoneReader
          stageRef={stageRef}
          scale={filmScale(presentation.fontScale)}
          pages={pages}
          pictures={pictures}
          index={snapped}
          canAdvance={!nextDisabled}
          waitHint={combatPending ? UI.waitToStartCombat : waitHint}
          onNext={goNext}
          onPrev={goPrev}
          tools={tools}
          renderPage={(page) => (
            <>
              <FilmPage
                page={page}
                state={state}
                onChoose={onChoose}
                onOpenCombat={onOpenCombat}
                onOpenEquipment={onOpenEquipment}
              />
              {closing(page)}
            </>
          )}
        />
          {episode && !combatOpen && !storyCheck ? (
            <EpisodeCard key={episode.number} card={episode} onDone={() => setEpisode(null)} />
          ) : null}
          {arrival && !episode && !combatOpen && !storyCheck ? (
            <MapArrival key={arrival.place} place={arrival.place} before={arrival.before} onDone={() => setArrival(null)} />
          ) : null}
          {storyCheck ? (
            <PhoneCheck
              state={state}
              sceneId={storyCheck.sceneId}
              picture={storyCheck.picture ?? FIRST_PICTURE}
              onRoll={rollStoryCheck}
              onClose={() => setStoryCheck(null)}
            />
          ) : null}
          {combatOpen && state.encounter && !state.encounter.aftermathRevealed ? (
            <FilmFight onClose={() => setCombatOpen(false)} onResumeStory={resumeAfterCombat} onRetreat={retreatFromCombat} />
          ) : null}
      <EquipmentDialog
        open={packOpen && !state.equipmentConfirmed}
        onClose={() => setPackOpen(false)}
        returnFocus={packFocus.current}
      />
    </div>
  );
}

/** The same check as in the book: the die is already rolled when it starts to turn. */
function PhoneCheck({
  state,
  sceneId,
  picture,
  onRoll,
  onClose,
}: {
  state: GameState;
  sceneId: string;
  picture: string;
  onRoll: () => void;
  onClose: () => void;
}) {
  const die = storyCheckResult(state, sceneId);
  const passed = die !== undefined && state.visited.includes(SCENE_BY_ID[sceneId]?.check?.onPass ?? "") && die >= 4;
  return (
    <FilmCheck
      picture={picture}
      title={UI.storyCheckTitle}
      need={UI.checkNeed}
      value={die}
      // Nobody is hurt when the clasp falls: no red, no cry.
      bad={die !== undefined && !passed && sceneId !== "prologue_clasp"}
      outcome={die === undefined ? [] : [(passed ? UI.checkPassed : UI.checkFailed).replace("{n}", String(die))]}
      rollLabel={UI.throwDice}
      goLabel={UI.readOn}
      onRoll={onRoll}
      onGo={onClose}
      onClose={onClose}
    />
  );
}

function pageIsPast(page: Page, sceneId: string): boolean {
  return page.blocks.length > 0 && page.blocks.every((block) => block.sceneId !== sceneId);
}
