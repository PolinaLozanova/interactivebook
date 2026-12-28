import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { bookWaitHint, UI } from "@/content/ui";
import { createDomMeasurer } from "@/book/measure";
import {
  indexForCursor,
  isAtEnd,
  isExclusivePage,
  nextIndex,
  paginate,
  prevIndex,
  snapIndex,
  withRoomAtEnd,
  type Page,
} from "@/engine/paginate";
import { SCENE_BY_ID } from "@/content/scenes";
import { encounterIsResolved } from "@/content/combat";
import {
  cursorAfterPreCombatRoll,
  encounterAftermathCursor,
} from "@/engine/encounter";
import { reduce } from "@/engine/game";
import {
  buildStream,
  annotateStream,
  blocksForScene,
  isBookEnding,
  canUnlockForward,
  cursorAfterFork,
  cursorFromBlock,
  defaultCursor,
  stateForReread,
} from "@/engine/reading";
import { choiceWillCommit } from "@/engine/diary";
import { STORY_CHECK_CHOICE, storyCheckResult } from "@/engine/transitions";
import { getAudio } from "@/audio/audio";
import { useGame } from "@/game/GameProvider";
import { CombatDialog } from "@/components/combat/CombatDialog";
import { EquipmentDialog } from "@/components/equipment/EquipmentDialog";
import { FolioContent } from "./FolioContent";
import { StoryCheckDialog } from "./StoryCheckDialog";

const SPREAD_MIN = 980;

function useLayoutDebug() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    if (new URLSearchParams(window.location.search).get("layoutDebug") === "1") {
      setEnabled(true);
    }
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, select, [role='dialog']")) {
        return;
      }
      if (!event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code !== "KeyD") return;
      event.preventDefault();
      setEnabled((value) => !value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return import.meta.env.DEV && enabled;
}

function layoutLabel(page: Page, number: number) {
  const fill = Math.round((page.fill ?? 0) * 100);
  const flag = page.flag ? ` · ${page.flag}` : "";
  return `${number} ${fill}% ${page.breakReason ?? "filled"}${flag}`;
}

export function BookView({
  onChoiceCommitted,
  onSpreadIndex,
}: {
  onChoiceCommitted?: (origin: HTMLElement) => void;
  onSpreadIndex?: (index: number, readCount: number) => void;
}) {
  const { state, presentation, dispatch, setCursor, toStart, openFinale, castRevision } = useGame();
  const spreadQuery = useMedia(SPREAD_MIN);
  const mobile = !useMedia(768);
  const stream = useMemo(() => buildStream(state), [state, castRevision]);
  const mobileScenes = useMemo(() => {
    if (!mobile) return [];
    return state.visited.flatMap((sceneId) => {
      const scene = SCENE_BY_ID[sceneId];
      if (!scene) return [];
      const sceneState = stateForReread(state, sceneId);
      const blocks = annotateStream(blocksForScene(scene, sceneState));
      return [{ sceneId, sceneState, page: { blocks } }];
    });
  }, [mobile, state, castRevision]);
  const stageRef = useRef<HTMLDivElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);
  const passiveCursor = useRef("");
  const probeRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [index, setIndex] = useState(0);
  const [combatOpen, setCombatOpen] = useState(false);
  const [storyCheck, setStoryCheck] = useState<{ sceneId: string; origin: HTMLElement } | null>(null);
  const [packOpen, setPackOpen] = useState(false);
  const combatFocus = useRef<HTMLElement | null>(null);
  const packFocus = useRef<HTMLElement | null>(null);
  const touchX = useRef<number | null>(null);
  const seenPreCombatRoll = useRef(
    state.encounter?.derenRoll != null ? `${state.encounter.id}:${state.encounter.derenRoll}` : "",
  );
  const knownBlockIds = useRef<Set<string> | null>(null);
  const pendingStoryReveal = useRef(false);
  const [revealIds, setRevealIds] = useState<Set<string>>(() => new Set());

  const spread = spreadQuery && !(pages[0]?.fallbackScroll);
  const layoutDebug = useLayoutDebug();

  const { sceneId: cursorScene, blockId: cursorBlock } = presentation.cursor;
  useLayoutEffect(() => {
    if (!mobile) {
      passiveCursor.current = "";
      return;
    }
    const key = `${cursorScene}/${cursorBlock}`;
    if (key === passiveCursor.current) return;
    passiveCursor.current = key;
    const scroller = mobileRef.current;
    if (!scroller) return;
    const section = Array.from(scroller.children).find(
      (child) => child instanceof HTMLElement && child.dataset.readerScene === cursorScene,
    );
    const blocks = section?.querySelectorAll<HTMLElement>("[data-reader-block]");
    const anchor = Array.from(blocks ?? []).find(
      (block) => block.dataset.readerBlock === cursorBlock,
    );
    if (section === scroller.firstElementChild && (!anchor || anchor === blocks?.[0])) {
      scroller.scrollTop = 0;
      return;
    }
    const target = anchor ?? section;
    if (target) {
      const inset = parseFloat(getComputedStyle(target).scrollMarginBlockStart) || 0;
      scroller.scrollTop +=
        target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - inset;
    }
  }, [mobile, cursorScene, cursorBlock]);

  useEffect(() => {
    const scroller = mobileRef.current;
    if (!mobile || !scroller) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const blocks = scroller.querySelectorAll<HTMLElement>("[data-reader-block]");
        const readingLine = scroller.getBoundingClientRect().top + scroller.clientHeight * 0.25;
        let current: HTMLElement | undefined;
        for (const block of blocks) {
          const rect = block.getBoundingClientRect();
          if (rect.top > readingLine && current) break;
          if (rect.height > 0) current = block;
        }
        const sceneId = current?.closest<HTMLElement>("[data-reader-scene]")?.dataset.readerScene;
        const blockId = current?.dataset.readerBlock;
        if (!sceneId || !blockId) return;
        const key = `${sceneId}/${blockId}`;
        if (key === passiveCursor.current) return;
        passiveCursor.current = key;
        setCursor(sceneId, blockId, 0);
      });
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", onScroll);
    };
  }, [mobile, setCursor]);

  useLayoutEffect(() => {
    const ids = stream.map((block) => block.id);
    if (knownBlockIds.current === null) {
      knownBlockIds.current = new Set(ids);
      return;
    }
    if (!pendingStoryReveal.current) {
      for (const id of ids) knownBlockIds.current.add(id);
      return;
    }
    pendingStoryReveal.current = false;
    const animateKinds = new Set([
      "paragraph",
      "heading",
      "choices",
      "encounterHeal",
      "ornament",
      "sceneDivider",
    ]);
    const fresh = stream.filter(
      (block) =>
        !knownBlockIds.current!.has(block.id) && animateKinds.has(block.kind),
    );
    for (const id of ids) knownBlockIds.current.add(id);
    setRevealIds(new Set(fresh.map((block) => block.id)));
  }, [stream]);

  useEffect(() => {
    if (revealIds.size === 0) return;
    const timer = window.setTimeout(() => setRevealIds(new Set()), 1200);
    return () => window.clearTimeout(timer);
  }, [revealIds]);

  useEffect(() => {
    if (!layoutDebug || pages.length === 0) return;
    for (const [pageIndex, page] of pages.entries()) {
      const fill = Math.round((page.fill ?? 0) * 100);
      const side = pageIndex % 2 === 0 ? "left" : "right";
      const note = page.flag ? ` · ${page.flag}` : "";
      console.info(
        `[pages] ${pageIndex + 1} ${side} ${fill}% ${page.breakReason ?? "filled"}${note}`,
      );
    }
  }, [layoutDebug, pages]);

  useLayoutEffect(() => {
    const probe = probeRef.current;
    const stage = stageRef.current;
    if (!probe || !stage) return;
    let frame = 0;
    let disposed = false;
    const paginateNow = () => {
      if (disposed) return;
      const folio = stage.querySelector(
        ".folio:not(.measure-probe)",
      ) as HTMLElement | null;
      const inner = folio?.querySelector(".folio-inner") as HTMLElement | null;
      const innerWidths = [...stage.querySelectorAll<HTMLElement>(".folio-inner")]
        .map((element) => element.getBoundingClientRect().width)
        .filter((width) => width > 0);
      const width = innerWidths.length > 0
        ? Math.min(...innerWidths)
        : folio?.clientWidth || probe.clientWidth;
      const height = inner?.clientHeight || Math.max(0, (folio?.clientHeight ?? 0) - 56);
      probe.style.width = `${width}px`;
      probe.style.setProperty(
        "--book-scale",
        String(presentation.fontScale / 100),
      );
      if (width < 80 || height < 80) return;
      let closingHeight = 0;
      if (isBookEnding(state)) {
        const button = document.createElement("button");
        button.className = "choice-btn mt-6";
        button.textContent = UI.toEnding;
        probe.replaceChildren(button);
        closingHeight = button.offsetHeight + (Number.parseFloat(getComputedStyle(button).marginTop) || 0) + 4;
        probe.replaceChildren();
      }
      const nextPages = withRoomAtEnd(paginate(
        stream,
        height,
        createDomMeasurer(
          probe,
          state.equipmentConfirmed ? state.inventory : undefined,
          state,
        ),
        { spread: spreadQuery && height >= 200 },
      ), height, closingHeight);
      const nextSpread = spreadQuery && !nextPages[0]?.fallbackScroll;
      setPages(nextPages);
      setIndex(
        snapIndex(
          indexForCursor(
            nextPages,
            presentation.cursor.sceneId,
            presentation.cursor.blockId,
            presentation.cursor.word,
          ),
          nextPages,
          nextSpread,
        ),
      );
    };
    const run = async () => {
      paginateNow();
      try {
        await document.fonts.ready;
      } catch {
        /* ignore */
      }
      paginateNow();
    };
    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        void run();
      });
    };
    void run();
    const observer = new ResizeObserver(schedule);
    observer.observe(stage);
    window.addEventListener("resize", schedule);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [stream, presentation.cursor, presentation.fontScale, spreadQuery, mobile]);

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

  const snapped = snapIndex(index, pages, spread);
  const left = pages[snapped];
  const right =
    spread &&
    !isExclusivePage(left) &&
    !isExclusivePage(pages[snapped + 1])
      ? pages[snapped + 1]
      : undefined;
  const exclusive = left && isExclusivePage(left);
  const atStart = snapped <= 0;
  const ready = pages.length > 0;
  const visibleEnd = (right && right.role !== "plate" && right.blocks.length > 0 ? right : left)?.blocks.at(-1);
  const visibleEndScene = visibleEnd?.sceneId;
  const visibleEndBlock = visibleEnd && cursorFromBlock(visibleEnd, 0).blockId;
  useEffect(() => {
    if (mobile || storyCheck || !visibleEndScene || !visibleEndBlock) return;
    dispatch({
      type: "readingProgress",
      sceneId: visibleEndScene,
      blockId: visibleEndBlock,
    });
  }, [dispatch, mobile, storyCheck, visibleEndScene, visibleEndBlock]);
  const atEnd = isAtEnd(snapped, pages, spread);
  const canUnlock = canUnlockForward(state);
  const nextDisabled = !ready || (atEnd && !canUnlock);
  const hasChoices = Boolean(
    left?.blocks.some((block) => block.kind === "choices") ||
      right?.blocks.some((block) => block.kind === "choices"),
  );
  const hasEquipment = Boolean(
    left?.blocks.some((block) => block.kind === "equipment") ||
      right?.blocks.some((block) => block.kind === "equipment"),
  );
  const combatPending = Boolean(
    state.encounter &&
      !encounterIsResolved(state.encounter) &&
      (left?.blocks.some((block) => block.kind === "encounter") ||
        right?.blocks.some((block) => block.kind === "encounter")),
  );
  const rollPending = Boolean(SCENE_BY_ID[state.sceneId]?.check);
  const waitHint = bookWaitHint({
    nextDisabled,
    combatPending,
    rollPending,
    hasChoices,
    hasEquipment: hasEquipment && !state.equipmentConfirmed,
  });

  function remember(pageIndex: number) {
    const first = pages[pageIndex];
    const page = first?.continuesOnFacingPage || (spread && first?.blocks.length === 0)
      ? pages[pageIndex + 1]
      : first;
    const block = page?.blocks[0];
    if (!block) return;
    const word =
      block.kind === "paragraph" ? (block.wordOffset ?? 0) : 0;
    const cursor = cursorFromBlock(block, word);
    setCursor(cursor.sceneId, cursor.blockId, cursor.word);
  }

  function goNext(fromButton: unknown = false) {
    const heard = Boolean(fromButton);
    if (!mobile && !atEnd) {
      const next = nextIndex(snapped, pages, spread);
      if (next === snapped) return;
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
    const prev = prevIndex(snapped, pages, spread);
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
    pendingStoryReveal.current = true;
    dispatch(action);
    setCursor(destination, "p:0", 0);
  }

  function onChoose(choiceId: string, origin: HTMLElement) {
    if (choiceId === STORY_CHECK_CHOICE) {
      setStoryCheck({ sceneId: state.sceneId, origin });
      return;
    }
    if (!choiceWillCommit(state, choiceId)) return;
    pendingStoryReveal.current = true;
    onChoiceCommitted?.(origin);
    const cursor = cursorAfterFork(state.sceneId, choiceId);
    dispatch({ type: "choose", choiceId });
    if (cursor) setCursor(cursor.sceneId, cursor.blockId, cursor.word);
  }

  function onOpenCombat(origin: HTMLElement) {
    if (!state.encounter || state.encounter.aftermathRevealed) return;
    if (encounterIsResolved(state.encounter) && !mobile) return;
    combatFocus.current = origin;
    setCombatOpen(true);
  }

  // A reload can land between the last blow and "Обратно към историята". The desktop
  // page has no button for that moment, so the result opens again by itself.
  const resultWaiting = Boolean(
    state.encounter &&
      encounterIsResolved(state.encounter) &&
      !state.encounter.aftermathRevealed,
  );
  useEffect(() => {
    if (resultWaiting && !mobile) setCombatOpen(true);
  }, [resultWaiting, mobile]);

  function resumeAfterCombat() {
    let next = state;
    if (state.encounter && !state.encounter.aftermathRevealed) {
      pendingStoryReveal.current = true;
      next = reduce(state, { type: "encounterReveal" });
      dispatch({ type: "encounterReveal" });
    }
    const cursor = encounterAftermathCursor(next);
    if (cursor) {
      setCursor(cursor.sceneId, cursor.blockId, cursor.word);
    }
    setCombatOpen(false);
  }

  function onOpenEquipment(origin: HTMLElement) {
    packFocus.current = origin;
    setPackOpen(true);
  }

  const navRef = useRef({ goNext, goPrev });
  navRef.current = { goNext, goPrev };
  const spreadReport = useRef(onSpreadIndex);
  spreadReport.current = onSpreadIndex;

  useEffect(() => {
    if (!mobile && !ready) return;
    const scene = mobile ? cursorScene : visibleEndScene;
    const block = mobile ? cursorBlock : visibleEndBlock;
    if (!scene || !block) return;
    // Automatic transitions may already have loaded several unread scenes.
    const last = stream.filter((item) => item.sceneId === scene && item.kind === "paragraph").at(-1);
    const complete = !last || !block.startsWith("p:") || cursorFromBlock(last).blockId === block;
    const count = state.visited.indexOf(scene) + Number(complete);
    spreadReport.current?.(mobile ? Number(cursorScene !== state.visited[0]) : snapped, count);
  }, [mobile, cursorScene, cursorBlock, state.visited, ready, snapped, visibleEndScene, visibleEndBlock, stream]);

  useEffect(() => {
    if (mobile) return;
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
  }, [mobile]);

  const leftNum = snapped + 1;
  const rightNum = right ? snapped + 2 : leftNum;
  const live = right
    ? UI.pagesSpread.replace("{a}", String(leftNum)).replace("{b}", String(rightNum))
    : UI.pageSingle.replace("{n}", String(leftNum));

  return (
    <div className={mobile ? "book-stage reader-mobile" : "book-stage"}>
      {mobile ? (
        <article
          className="folio single-leaf reader-mobile-scene"
          style={{ ["--book-scale" as string]: String(presentation.fontScale / 100) }}
        >
          <div
            ref={mobileRef}
            className="folio-inner reader-mobile-scroll"
            role="region"
            aria-label={UI.title}
            tabIndex={0}
          >
            {mobileScenes.map(({ sceneId, sceneState, page }) => (
              <section key={sceneId} data-reader-scene={sceneId}>
                <FolioContent
                  page={page}
                  state={sceneState}
                  historical={sceneId !== state.sceneId}
                  revealIds={revealIds}
                  mobile
                  onChoose={onChoose}
                  onOpenCombat={onOpenCombat}
                  onOpenEquipment={onOpenEquipment}
                />
              </section>
            ))}
            {isBookEnding(state) ? (
              <div className="reader-mobile-footer">
                <button type="button" className="choice-btn" onClick={openFinale}>
                  {UI.toEnding}
                </button>
              </div>
            ) : canUnlock || SCENE_BY_ID[state.sceneId]?.kind === "unwritten" ? (
              <div className="reader-mobile-footer">
                <button
                  type="button"
                  className="choice-btn"
                  onClick={canUnlock ? () => goNext(true) : toStart}
                >
                  {canUnlock ? SCENE_BY_ID[state.sceneId]?.continueLabel ?? UI.readOn : UI.backToMenu}
                </button>
              </div>
            ) : null}
          </div>
        </article>
      ) : (
        <>
      <button
        type="button"
        className="book-nav"
        aria-label={UI.prevPage}
        disabled={atStart}
        onClick={goPrev}
      >
        ‹
      </button>
      <div
        ref={stageRef}
        className={spread ? "book-spread" : "book-spread single"}
        style={{ ["--book-scale" as string]: String(presentation.fontScale / 100) }}
        onTouchStart={(event) => {
          const target = event.target as HTMLElement | null;
          if (target?.closest("button, [data-qty], [role='dialog']")) {
            touchX.current = null;
            return;
          }
          touchX.current = event.changedTouches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const start = touchX.current;
          const end = event.changedTouches[0]?.clientX;
          touchX.current = null;
          if (start == null || end == null) return;
          const delta = end - start;
          if (Math.abs(delta) < 56) return;
          if (delta < 0) goNext();
          else goPrev();
        }}
      >
        <div ref={probeRef} className="folio measure-probe" />
        <article
          className={spread ? "folio left" : "folio single-leaf"}
          aria-label={live}
        >
          <div
            className={
              left?.fallbackScroll ||
              (left?.blocks.some((block) => block.kind === "equipment") &&
                !state.equipmentConfirmed)
                ? "folio-inner scroll-fallback"
                : "folio-inner"
            }
          >
            {left ? (
              <FolioContent
                page={left}
                state={state}
                historical={pageIsPast(left, state.sceneId)}
                revealIds={revealIds}
                onChoose={onChoose}
                onOpenCombat={onOpenCombat}
                onOpenEquipment={onOpenEquipment}
              />
            ) : null}
            {isBookEnding(state) && atEnd && left && !pageIsPast(left, state.sceneId) && (!right || pageIsPast(right, state.sceneId)) ? (
              <button type="button" className="choice-btn mt-6" onClick={openFinale}>
                {UI.toEnding}
              </button>
            ) : null}
            {exclusive && left?.blocks[0]?.kind === "unwritten" ? (
              <button
                type="button"
                className="choice-btn mt-6"
                onClick={toStart}
              >
                {UI.backToMenu}
              </button>
            ) : null}
          </div>
          <p className="folio-num">{leftNum}</p>
        </article>
        {spread ? (
          <article className="folio right">
            <div
              className={
                right?.fallbackScroll ||
                (right?.blocks.some((block) => block.kind === "equipment") &&
                  !state.equipmentConfirmed)
                  ? "folio-inner scroll-fallback"
                  : "folio-inner"
              }
            >
              {right ? (
                <FolioContent
                  page={right}
                  state={state}
                  historical={pageIsPast(right, state.sceneId)}
                  revealIds={revealIds}
                  onChoose={onChoose}
                  onOpenCombat={onOpenCombat}
                  onOpenEquipment={onOpenEquipment}
                />
              ) : null}
              {isBookEnding(state) && atEnd && right && !pageIsPast(right, state.sceneId) ? (
                <button type="button" className="choice-btn mt-6" onClick={openFinale}>
                  {UI.toEnding}
                </button>
              ) : null}
            </div>
            <p className="folio-num">{right ? rightNum : ""}</p>
          </article>
        ) : null}
      </div>
      <button
        type="button"
        className="book-nav"
        aria-label={UI.nextPage}
        disabled={nextDisabled}
        onClick={goNext}
      >
        ›
      </button>
      <p className="book-progress" aria-live="polite">
        {live}
        {waitHint ? ` · ${waitHint}` : ""}
      </p>
      {layoutDebug && left ? (
        <p className="layout-debug">
          <span className={left.flag ? "flagged" : undefined}>{layoutLabel(left, leftNum)}</span>
          {right ? (
            <span className={right.flag ? "flagged" : undefined}>
              {` · ${layoutLabel(right, rightNum)}`}
            </span>
          ) : null}
        </p>
      ) : null}
        </>
      )}
      <StoryCheckDialog
        open={storyCheck !== null}
        result={storyCheck ? storyCheckResult(state, storyCheck.sceneId) : undefined}
        returnFocus={storyCheck?.origin ?? null}
        onRoll={rollStoryCheck}
        onClose={() => setStoryCheck(null)}
      />
      <CombatDialog
        open={
          combatOpen &&
          Boolean(state.encounter) &&
          !state.encounter?.aftermathRevealed
        }
        onClose={() => {
          if (state.encounter && encounterIsResolved(state.encounter)) {
            resumeAfterCombat();
            return;
          }
          setCombatOpen(false);
        }}
        onResumeStory={resumeAfterCombat}
        returnFocus={combatFocus.current}
      />
      <EquipmentDialog
        open={packOpen && !state.equipmentConfirmed}
        onClose={() => setPackOpen(false)}
        returnFocus={packFocus.current}
      />
    </div>
  );
}

function pageIsPast(page: Page, sceneId: string): boolean {
  return page.blocks.length > 0 && page.blocks.every((block) => block.sceneId !== sceneId);
}

function useMedia(minWidth: number): boolean {
  const [matches, setMatches] = useState(
    () => window.matchMedia(`(min-width: ${minWidth}px)`).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(`(min-width: ${minWidth}px)`);
    const onChange = () => setMatches(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [minWidth]);
  return matches;
}
