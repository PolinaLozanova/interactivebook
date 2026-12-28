import { haptic } from "./haptics";
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { getAudio } from "@/audio/audio";
import { UI } from "@/content/ui";
import type { Page } from "@/engine/paginate";
import { ChevronIcon } from "@/components/book/UiIcons";
import { ChoiceArmContext } from "./ChoiceArm";
import { GestureHint } from "./GestureHint";
import { afterDrag, dragOffset, tapSide } from "./gesture";

const TURN_MS = 260;
const HINT_MS = 2600;

type Turn = { to: 1 | -1; animation: Animation };

/**
 * One page at a time on the whole screen. The leaf being read lies on the next one and the
 * previous one waits to the left, so a finger can pull either of them.
 */
export function PhoneReader({
  stageRef,
  probeRef,
  scale,
  pages,
  index,
  canAdvance,
  waitHint,
  onNext,
  onPrev,
  tools,
  renderPage,
}: {
  stageRef: RefObject<HTMLDivElement | null>;
  probeRef: RefObject<HTMLDivElement | null>;
  scale: number;
  pages: Page[];
  index: number;
  canAdvance: boolean;
  waitHint: string | null;
  onNext: (silent?: boolean) => void;
  onPrev: (silent?: boolean) => void;
  tools?: ReactNode;
  renderPage: (page: Page) => ReactNode;
}) {
  const leaves = useRef(new Map<number, HTMLElement>());
  const turning = useRef<Turn | null>(null);
  const press = useRef<{ id: number; x: number; y: number; at: number; dragging: boolean } | null>(null);
  const swallowClick = useRef(false);
  const turned = useRef(false);
  const [wait, setWait] = useState<string | null>(null);
  const [arriving, setArriving] = useState(false);
  const shown = useRef<Page | undefined>(undefined);
  const arm = useContext(ChoiceArmContext);
  const armed = arm?.armed ?? null;
  const last = index >= pages.length - 1;

  useLayoutEffect(() => {
    // The class names now put every leaf where the movement left it.
    turning.current?.animation.cancel();
    turning.current = null;
    for (const leaf of leaves.current.values()) leaf.style.transform = "";
    setWait(null);
    // A page reached by a decision or a fight was not pulled in by the finger, so it settles in.
    if (shown.current && !turned.current) setArriving(true);
    turned.current = false;
    shown.current = pages[index];
  }, [index, pages.length]);

  useEffect(() => {
    if (!wait) return;
    const timer = window.setTimeout(() => setWait(null), HINT_MS);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const width = () => stageRef.current?.clientWidth || window.innerWidth;
  const moving = (to: 1 | -1) => leaves.current.get(to === 1 ? index : index - 1);

  /** Commits the turn that is still moving, so quick touches never wait for it. */
  function land() {
    const turn = turning.current;
    if (!turn) return;
    turning.current = null;
    turned.current = true;
    flushSync(() => (turn.to === 1 ? onNext(true) : onPrev(true)));
    turn.animation.cancel();
  }

  function turnTo(to: 1 | -1, from = 0) {
    if (to === 1 && !canAdvance) {
      setWait(waitHint);
      return;
    }
    if (to === -1 && index <= 0) return;
    getAudio().playEffect("pageTurn");
    const leaf = moving(to);
    // The next scene is not laid out yet: there is no leaf to lie under this one.
    if (!leaf || (to === 1 && last) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      turned.current = !(to === 1 && last);
      if (to === 1) onNext(true);
      else onPrev(true);
      return;
    }
    const full = width() * 1.04;
    const start = to === 1 ? from : -full + from;
    const end = to === 1 ? -full : 0;
    leaf.style.transform = "";
    const animation = leaf.animate(
      [{ transform: `translateX(${start}px)` }, { transform: `translateX(${end}px)` }],
      { duration: Math.max(120, TURN_MS * Math.abs((end - start) / full)), easing: "cubic-bezier(0.3, 0.1, 0.25, 1)", fill: "forwards" },
    );
    turning.current = { to, animation };
    animation.onfinish = () => {
      if (turning.current?.animation === animation) land();
    };
  }

  function settle() {
    for (const leaf of leaves.current.values()) {
      if (!leaf.style.transform) continue;
      const from = leaf.style.transform;
      leaf.style.transform = "";
      leaf.animate([{ transform: from }, { transform: getComputedStyle(leaf).transform }], { duration: 160, easing: "ease-out" });
    }
  }

  function onPointerDown(event: ReactPointerEvent) {
    swallowClick.current = false;
    if (!event.isPrimary) {
      press.current = null;
      settle();
      return;
    }
    press.current = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, dragging: false };
  }

  function onPointerMove(event: ReactPointerEvent) {
    const start = press.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.dragging) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
        // Up and down is not a page turn, and it is not a touch on a button either.
        swallowClick.current = true;
        press.current = null;
        return;
      }
      if (Math.abs(dx) < 10) return;
      if (turning.current) land();
      start.dragging = true;
      swallowClick.current = true;
      arm?.arm(null);
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }
    const to = dx < 0 ? 1 : -1;
    const open = to === 1 ? canAdvance && !last : index > 0;
    const offset = dragOffset(dx, width(), open);
    const current = leaves.current.get(index);
    const previous = leaves.current.get(index - 1);
    if (to === 1 || !open) {
      if (current) current.style.transform = `translateX(${offset}px)`;
      if (previous) previous.style.transform = "";
    } else {
      if (current) current.style.transform = "";
      if (previous) previous.style.transform = `translateX(${-width() * 1.04 + offset}px)`;
    }
  }

  function onPointerUp(event: ReactPointerEvent) {
    const start = press.current;
    press.current = null;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    if (start.dragging) {
      const to = afterDrag(dx, event.timeStamp - start.at, width());
      const open = to === 1 ? canAdvance && !last : to === -1 && index > 0;
      if (to && open) turnTo(to, dx);
      else {
        settle();
        if (to === 1) turnTo(1);
      }
      return;
    }
    const target = event.target as HTMLElement;
    if (target.closest("button, a, input, [role='dialog']")) return;
    if (armed) {
      arm?.arm(null);
      return;
    }
    if (turning.current) land();
    const box = stageRef.current?.getBoundingClientRect();
    if (!box) return;
    // Land first: the page under the finger may already be a new one.
    side.current(tapSide(event.clientX - box.left, box.width));
  }

  const side = useRef((_to: 1 | -1) => {});
  side.current = (to) => turnTo(to);

  const window3 = pages.length ? [index - 1, index, index + 1].filter((at) => at >= 0 && at < pages.length) : [0];

  return (
    <div className="phone-reader" style={{ "--book-scale": scale } as CSSProperties}>
      <div
        ref={stageRef}
        className="phone-pages"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { press.current = null; settle(); }}
        onClickCapture={(event) => {
          if (!swallowClick.current) return;
          swallowClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <div className="phone-leaf phone-probe" aria-hidden="true">
          <div className="folio-inner"><div ref={probeRef} className="phone-measure" /></div>
        </div>
        {window3.map((at) => {
          const page = pages[at];
          const current = at === index || !pages.length;
          return (
            <article
              key={at}
              ref={(node) => {
                if (node) leaves.current.set(at, node);
                else leaves.current.delete(at);
              }}
              className={[
                "phone-leaf",
                current ? "is-current" : at < index ? "is-before" : "is-after",
                current && arriving ? "is-arriving" : "",
                page?.role === "plate" ? "is-picture" : "",
              ].filter(Boolean).join(" ")}
              aria-label={UI.pageSingle.replace("{n}", String(at + 1))}
              aria-hidden={!current || undefined}
              inert={!current}
              onAnimationEnd={(event) => {
                if (event.target === event.currentTarget) setArriving(false);
              }}
            >
              <p className="phone-num" aria-hidden="true">{at + 1}</p>
              <div className={page?.fallbackScroll ? "folio-inner scroll-fallback" : "folio-inner"}>
                {page ? renderPage(page) : null}
              </div>
            </article>
          );
        })}
        {wait ? <p className="phone-wait" role="status">{wait}</p> : null}
      </div>
      <div className="phone-foot">
        <nav className="phone-bar" aria-label={UI.phoneMenu} inert={armed !== null}>
          <button type="button" className="phone-bar-btn" aria-label={UI.prevPage} disabled={index <= 0}
            onClick={() => { land(); side.current(-1); }}>
            <ChevronIcon left />
          </button>
          {tools}
          <button type="button" className="phone-bar-btn is-next" aria-label={UI.nextPage}
            aria-disabled={!canAdvance || undefined}
            onClick={() => { land(); side.current(1); }}>
            <ChevronIcon />
          </button>
        </nav>
        {/* Over the bar, never beside it: the page must not change its size under a marked answer. */}
        {armed ? (
          <div className="phone-bar phone-confirm">
            <button type="button" className="phone-confirm-no" onClick={() => arm?.arm(null)}>{UI.castCancel}</button>
            <button type="button" className="phone-confirm-yes" onClick={() => { haptic("choice"); armed.commit(); }}>{UI.confirmChoice}</button>
          </div>
        ) : null}
      </div>
      <GestureHint />
    </div>
  );
}
