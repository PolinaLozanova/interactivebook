import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { getAudio } from "@/audio/audio";
import { ChevronIcon } from "@/components/book/UiIcons";
import { LivingPicture } from "./LivingPicture";
import { EPISODES } from "@/content/episodes";
import { isMemory, pictureSrc, turnsDark } from "@/content/film";
import { LIFTED } from "@/content/filmLift";
import { placeOf } from "@/content/places";
import { UI } from "@/content/ui";
import { collectPictures } from "@/engine/collection";
import type { Page } from "@/engine/pages";
import { afterDrag, tapSide } from "./gesture";

const HINT_MS = 2600;
/** After this many touches the reader knows how the story goes on. */
const TAUGHT = 3;
const KEY = "book_phone_hint";

/** Slow looks over one painting: near, far, a little to the side. The next beat looks elsewhere. */
type Layer = { name: string; enter: "fade" | "brush" | "dark" | "done"; look: string; key: number; settled: boolean };

const LOOKS = [
  "scale(1.03)",
  "scale(1.22) translate(-3%, 1%)",
  "scale(1.34) translate(4%, -2%)",
  "scale(1.12) translate(2%, 2%)",
  "scale(1.42) translate(-4%, -3%)",
  "scale(1.18) translate(3%, 1%)",
];

const isGate = (page?: Page) => Boolean(page?.blocks.some((block) => block.kind !== "paragraph"));

function taught(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return TAUGHT;
  }
}

/**
 * The story as living pictures: one painting over the whole screen and a few lines on its dark lower
 * part. A touch goes on, a touch at the left edge goes back. Decisions and fights stop the touch.
 */
export function PhoneReader({
  stageRef,
  scale,
  pages,
  pictures,
  index,
  canAdvance,
  waitHint,
  onNext,
  onPrev,
  tools,
  renderPage,
}: {
  stageRef: RefObject<HTMLDivElement | null>;
  scale: number;
  pages: Page[];
  pictures: readonly string[];
  index: number;
  canAdvance: boolean;
  waitHint: string | null;
  onNext: (silent?: boolean) => void;
  onPrev: (silent?: boolean) => void;
  tools?: ReactNode;
  renderPage: (page: Page) => ReactNode;
}) {
  const press = useRef<{ id: number; x: number; y: number; at: number; copy: Element | null } | null>(null);
  /** A plain touch is answered by its click, so that no late click can fall on the next beat. */
  const touch = useRef(false);
  const [wait, setWait] = useState<string | null>(null);
  const [lessons, setLessons] = useState(taught);
  const page = pages[index];
  const picture = pictures[index];

  const place = placeOf(picture);
  useEffect(() => getAudio().setPlace(place), [place]);
  useEffect(() => () => getAudio().setPlace(null), []);

  useEffect(() => collectPictures(pictures.slice(0, index + 1)), [index, pictures]);

  // The next painting is fetched before it is needed.
  useEffect(() => {
    const ahead = pictures.slice(index + 1).find((item) => item !== picture);
    if (ahead) new Image().src = pictureSrc(ahead);
  }, [index, picture, pictures]);

  const look = useMemo(() => {
    let at = index;
    while (at > 0 && pictures[at - 1] === picture) at -= 1;
    return LOOKS[(index - at) % LOOKS.length]!;
  }, [index, picture, pictures]);

  // The painting before stays under the new one, as it was, while that one comes up. Most paintings
  // melt into the next, a new scene is brushed on, and the darkest moments go through black.
  const [layers, setLayers] = useState<Layer[]>([]);
  const seen = useRef<{ index: number; look: string; key: number }>({ index: -1, look: LOOKS[0]!, key: 0 });
  const sceneId = page?.blocks[0]?.sceneId;
  const newScene = index > 0 && pages[index - 1]?.blocks[0]?.sceneId !== sceneId;
  useLayoutEffect(() => {
    if (!picture) return;
    const { index: from, look: left } = seen.current;
    const onward = index > from;
    seen.current.index = index;
    seen.current.look = look;
    setLayers((old) => {
      const last = old.at(-1);
      if (last?.name === picture) return old;
      const enter = !last ? "fade" : !onward || !newScene ? "fade" : turnsDark(sceneId) ? "dark" : "brush";
      return [...(last ? [{ ...last, look: left }] : []), { name: picture, enter, look, key: ++seen.current.key, settled: Boolean(last && isMemory(last.name)) || !onward }];
    });
  }, [index, look, newScene, picture, sceneId]);

  // The brush is needed at once when a scene begins.
  useEffect(() => {
    new Image().src = "/images/ui/brush-in.webp";
  }, []);

  const way = useMemo(() => {
    // A new part begins its marks anew.
    const opens = (at: number) => {
      const scene = pages[at]?.blocks[0]?.sceneId;
      return Boolean(scene && EPISODES.has(scene) && pages[at - 1]?.blocks[0]?.sceneId !== scene);
    };
    let from = index;
    while (from > 0 && !opens(from) && !isGate(pages[from - 1])) from -= 1;
    let to = index;
    while (to < pages.length - 1 && !isGate(pages[to]) && !opens(to + 1)) to += 1;
    return { at: index - from, count: to - from + 1 };
  }, [index, pages]);

  useEffect(() => setWait(null), [index, pages.length]);
  useEffect(() => {
    if (!wait) return;
    const timer = window.setTimeout(() => setWait(null), HINT_MS);
    return () => window.clearTimeout(timer);
  }, [wait]);

  function turn(to: 1 | -1) {
    if (to === -1) {
      if (index > 0) {
        getAudio().playEffect("pageTurn");
        onPrev(true);
      }
      return;
    }
    if (!canAdvance) {
      setWait(waitHint);
      return;
    }
    getAudio().playEffect("pageTurn");
    if (lessons < TAUGHT) {
      setLessons(lessons + 1);
      try {
        localStorage.setItem(KEY, String(lessons + 1));
      } catch {
        /* The hint may show again; reading does not depend on it. */
      }
    }
    onNext(true);
  }

  function onPointerDown(event: ReactPointerEvent) {
    const target = event.target as HTMLElement;
    // Asked here and not when the finger leaves: a held answer may be gone by then.
    const own = target.closest("button, a, input, [role='dialog'], .map-scene");
    touch.current = event.isPrimary && !own;
    press.current = event.isPrimary && !own
      ? { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, copy: target.closest(".film-copy") }
      : null;
  }

  function onPointerUp(event: ReactPointerEvent) {
    const start = press.current;
    press.current = null;
    if (!start || start.id !== event.pointerId) return;
    const box = stageRef.current?.getBoundingClientRect();
    if (!box) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) <= 14 && Math.abs(dy) <= 14) return;
    touch.current = false;
    if (Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx)) {
      // A long answer list scrolls under the finger; there a pull is not a turn.
      const list = start.copy;
      if (list && list.scrollHeight > list.clientHeight + 2) return;
      turn(dy < 0 ? 1 : -1);
      return;
    }
    const to = afterDrag(dx, event.timeStamp - start.at, box.width);
    if (to) turn(to);
  }

  function onClick(event: ReactMouseEvent) {
    if (!touch.current) return;
    touch.current = false;
    const box = stageRef.current?.getBoundingClientRect();
    if (box) turn(tapSide(event.clientX - box.left, box.width));
  }

  return (
    <div
      ref={stageRef}
      className={["film", isGate(page) ? "is-gate" : "", picture && LIFTED[picture] ? "is-lifted" : ""].join(" ")}
      style={{ "--film-scale": scale } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { press.current = null; touch.current = false; }}
      onClick={onClick}
    >
      <div className="film-stage" aria-hidden="true">
        {layers.map((layer, at) => (
          <div
            key={layer.key}
            className={at === layers.length - 1 ? `film-layer enters-${layer.enter}` : "film-layer"}
            onAnimationEnd={(event) => {
              // The mask is heavy to keep, so it goes as soon as the painting is whole.
              if (event.target !== event.currentTarget || layer.enter !== "brush") return;
              setLayers((old) => old.map((item) => (item.key === layer.key ? { ...item, enter: "done" } : item)));
            }}
          >
            <LivingPicture
              name={layer.name}
              look={at === layers.length - 1 ? look : layer.look}
              top={at === layers.length - 1}
              settled={layer.settled}
            />
          </div>
        ))}
      </div>
      <div className="film-shade" aria-hidden="true" />
      <article key={`${index}-${page?.blocks[0]?.id ?? ""}`} className="film-copy" aria-label={UI.pageSingle.replace("{n}", String(index + 1))}>
        {page ? renderPage(page) : null}
      </article>
      <header className="film-top">
        <button type="button" className="phone-bar-btn" data-quiet="true" aria-label={UI.goBack} disabled={index <= 0} onClick={() => turn(-1)}>
          <ChevronIcon left />
        </button>
        <span className="film-tools">{tools}</span>
      </header>
      <footer className="film-foot">
        {isGate(page) ? null : (
          <>
            {/* One mark for every touch until the next decision or fight. */}
            <span className={way.count > 24 ? "film-way is-dense" : "film-way"} aria-hidden="true">
              {Array.from({ length: way.count }, (_, at) => <i key={at} className={at === way.at ? "is-now" : at < way.at ? "is-past" : ""} />)}
            </span>
            {canAdvance ? (
              <button type="button" data-quiet="true" className={lessons < TAUGHT ? "film-next" : "film-next is-known"} onClick={() => turn(1)}>
                {lessons < TAUGHT ? UI.tapHint : <span className="sr-only">{UI.nextPage}</span>}
              </button>
            ) : null}
          </>
        )}
      </footer>
      {wait ? <p className="film-wait" role="status">{wait}</p> : null}
    </div>
  );
}
