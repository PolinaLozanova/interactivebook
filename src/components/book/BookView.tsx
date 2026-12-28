import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { bookWaitHint, UI } from "@/content/ui";
import { createDomMeasurer } from "@/book/measure";
import {
  indexForCursor,
  isAtEnd,
  isExclusivePage,
  pictureCursor,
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
  isBookEnding,
  canUnlockForward,
  cursorAfterFork,
  cursorFromBlock,
  defaultCursor,
} from "@/engine/reading";
import { choiceWillCommit } from "@/engine/diary";
import { STORY_CHECK_CHOICE, storyCheckResult } from "@/engine/transitions";
import { getAudio } from "@/audio/audio";
import { decisionIllustration } from "@/content/decisionIllustrations";
import { useGame } from "@/game/GameProvider";
import { CombatDialog } from "@/components/combat/CombatDialog";
import { EquipmentDialog } from "@/components/equipment/EquipmentDialog";
import { FolioContent } from "./FolioContent";
import { StoryCheckDialog } from "./StoryCheckDialog";
import { ChoiceArmContext, type ArmedChoice } from "@/components/phone/ChoiceArm";
import { PhoneReader } from "@/components/phone/PhoneReader";
import { BACK_LEVEL } from "@/components/phone/backStack";
import { useBack } from "@/components/phone/useBack";
import { usePhone } from "@/components/phone/usePhone";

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
  tools,
}: {
  onChoiceCommitted?: (origin: HTMLElement) => void;
  onSpreadIndex?: (index: number, readCount: number) => void;
  /** Diary, pack and menu buttons for the bar under a phone page. */
  tools?: ReactNode;
}) {
  const { state, presentation, dispatch, setCursor, toStart, openFinale, castRevision } = useGame();
  const phone = usePhone();
  const spreadQuery = useMedia(SPREAD_MIN) && !phone;
  const stream = useMemo(() => buildStream(state), [state, castRevision]);
  const stageRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [index, setIndex] = useState(0);
  const [combatOpen, setCombatOpen] = useState(false);
  const [storyCheck, setStoryCheck] = useState<{ sceneId: string; origin: HTMLElement } | null>(null);
  const [packOpen, setPackOpen] = useState(false);
  const [armed, setArmed] = useState<ArmedChoice | null>(null);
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
        phone ? ".phone-probe" : ".folio:not(.measure-probe)",
      ) as HTMLElement | null;
      const inner = folio?.querySelector(".folio-inner") as HTMLElement | null;
      const innerWidths = [...(phone && folio ? folio : stage).querySelectorAll<HTMLElement>(".folio-inner")]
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
        { spread: spreadQuery && height >= 200, leaves: phone },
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
  }, [stream, presentation.cursor, presentation.fontScale, spreadQuery, phone]);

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
    if (storyCheck || !visibleEndScene || !visibleEndBlock) return;
    dispatch({
      type: "readingProgress",
      sceneId: visibleEndScene,
      blockId: visibleEndBlock,
    });
  }, [dispatch, storyCheck, visibleEndScene, visibleEndBlock]);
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
    const picture = first?.role === "plate" ? first.blocks[0] : undefined;
    if (phone && picture) {
      setCursor(picture.sceneId, pictureCursor(picture.id), 0);
      return;
    }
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
    if (!atEnd) {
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
    // On a phone the picture of the decision comes first, when there is one, then the text after it.
    const picture = phone && cursor && decisionIllustration(state.sceneId);
    if (picture) setCursor(state.sceneId, pictureCursor(picture.plateId), 0);
    else if (cursor) setCursor(cursor.sceneId, cursor.blockId, cursor.word);
  }

  function onOpenCombat(origin: HTMLElement) {
    if (!state.encounter || state.encounter.aftermathRevealed) return;
    if (encounterIsResolved(state.encounter)) return;
    combatFocus.current = origin;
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
    if (!ready) return;
    const scene = visibleEndScene;
    const block = visibleEndBlock;
    if (!scene || !block) return;
    // Automatic transitions may already have loaded several unread scenes.
    const last = stream.filter((item) => item.sceneId === scene && item.kind === "paragraph").at(-1);
    const complete = !last || !block.startsWith("p:") || cursorFromBlock(last).blockId === block;
    const count = state.visited.indexOf(scene) + Number(complete);
    spreadReport.current?.(snapped, count);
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

  useEffect(() => setArmed(null), [snapped, state]);
  // Back turns a page; from the first page it leaves for the cover. The place is saved either way.
  useBack(true, () => {
    if (atStart) toStart();
    else goPrev();
  }, BACK_LEVEL.page);
  useBack(armed !== null, () => setArmed(null));

  const leftNum = snapped + 1;
  const rightNum = right ? snapped + 2 : leftNum;
  const live = right
    ? UI.pagesSpread.replace("{a}", String(leftNum)).replace("{b}", String(rightNum))
    : UI.pageSingle.replace("{n}", String(leftNum));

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
    <div className={phone ? "phone-stage" : "book-stage"}>
      {phone ? (
        <ChoiceArmContext value={{ armed, arm: setArmed }}>
          <PhoneReader
            stageRef={stageRef}
            probeRef={probeRef}
            scale={presentation.fontScale / 100}
            pages={pages}
            index={snapped}
            canAdvance={!nextDisabled}
            waitHint={combatPending ? UI.waitToStartCombat : waitHint}
            onNext={goNext}
            onPrev={goPrev}
            tools={tools}
            renderPage={(page) => (
              <>
                <FolioContent
                  page={page}
                  state={state}
                  historical={pageIsPast(page, state.sceneId)}
                  onChoose={onChoose}
                  onOpenCombat={onOpenCombat}
                  onOpenEquipment={onOpenEquipment}
                />
                {closing(page)}
              </>
            )}
          />
        </ChoiceArmContext>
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
