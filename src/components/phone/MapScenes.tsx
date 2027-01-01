import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from "react";
import { getAudio } from "@/audio/audio";
import { prefersReducedMotion } from "./motion";
import { DialogCloseButton } from "@/components/book/DialogCloseButton";
import { applyCast } from "@/content/cast";
import { WORLD, type WorldId } from "@/content/world";
import { UI } from "@/content/ui";
import { useAtlas } from "@/engine/atlas";
import { haptic } from "./haptics";
import { useBack } from "./useBack";
import { LAND_H, LAND_W, trailBetween, WorldMap, type Camera } from "./WorldMap";

const NEAR = 1.5;

function over(id: WorldId, zoom = NEAR): Camera {
  return { x: WORLD[id].at[0], y: WORLD[id].at[1], zoom };
}

/**
 * A place comes into sight. Between neighbours the camera goes along; from far away it goes through
 * thick fog, so nobody can tell from the drawing how long the road was.
 */
export function MapArrival({ place, before, onDone }: { place: WorldId; before: readonly WorldId[]; onDone: () => void }) {
  const from = before.at(-1) ?? place;
  const near = trailBetween(from, place) !== null;
  const [gone, setGone] = useState(false);
  const [ready, setReady] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const glide = near ? 2200 : 0;
  useBack(true, onDone);

  useEffect(() => {
    const start = window.setTimeout(() => setGone(true), 60);
    const open = window.setTimeout(() => { setReady(true); haptic("land"); }, near ? 3000 : 1900);
    getAudio().playEffect("pageTurn");
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(open);
    };
  }, [near]);
  useEffect(() => {
    if (ready) button.current?.focus({ preventScroll: true });
  }, [ready]);

  return (
    <div className="map-scene" role="dialog" aria-modal="true" aria-label={applyCast(WORLD[place].title)} onClick={() => { if (ready) onDone(); }}>
      <div className="map-view">
        <WorldMap camera={near && !gone ? over(from) : over(place)} glide={gone ? glide : 0} now={[...before, place]} opens={gone ? place : null} here={place} />
      </div>
      {near ? null : <div className="map-white" aria-hidden="true" />}
      <div className="map-edge" aria-hidden="true" />
      <div className={ready ? "map-foot is-ready" : "map-foot"}>
        <button ref={button} type="button" className="film-main" disabled={!ready} onClick={(event) => { event.stopPropagation(); onDone(); }}>
          {UI.readOn}
        </button>
      </div>
    </div>
  );
}

/** What has to stay in sight, in percent of the drawing. */
type Box = { left: number; right: number; top: number; bottom: number };
type Limits = Box & { min: number; max: number; /** The camera may always stand over the middle of a seen place. */ at?: Box };

/** The middle of the screen that the camera looks at, and the height of what lies over the map at the top. */
const EYE = 0.46;
const HEAD = 104;

/** Between these the camera may stand: a small land stays whole on the screen, a large one covers it. */
function span(from: number, to: number, before: number, after: number): [number, number] {
  const a = to - after;
  const b = from + before;
  return a < b ? [a, b] : [b, a];
}

/** One finger moves the map, two bring it nearer. What is seen never leaves the screen. */
function useFingers(start: () => Camera, limits: Limits) {
  const [camera, setCamera] = useState<Camera>(() => keep(start()));
  const [glide, setGlide] = useState(0);
  const fingers = useRef(new Map<number, { x: number; y: number }>());

  function keep(next: Camera): Camera {
    const zoom = Math.min(limits.max, Math.max(limits.min, next.zoom));
    const wide = (window.innerWidth / (LAND_W * zoom)) * 100;
    const high = (window.innerHeight / (LAND_H * zoom)) * 100;
    const head = (HEAD / (LAND_H * zoom)) * 100;
    const [left, right] = span(limits.left, limits.right, wide / 2, wide / 2);
    const [top, bottom] = span(limits.top, limits.bottom, high * EYE - head, high * (1 - EYE));
    const at = limits.at ?? { left, right, top, bottom };
    return {
      zoom,
      x: Math.min(Math.max(right, at.right), Math.max(Math.min(left, at.left), next.x)),
      y: Math.min(Math.max(bottom, at.bottom), Math.max(Math.min(top, at.top), next.y)),
    };
  }

  function onPointerDown(event: ReactPointerEvent) {
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    // On a mark the finger may still be a plain touch; there it is caught only once it moves.
    if (!(event.target as Element).closest("button")) (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    setGlide(0);
  }

  function onPointerMove(event: ReactPointerEvent) {
    const last = fingers.current.get(event.pointerId);
    if (!last) return;
    const point = { x: event.clientX, y: event.clientY };
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
    fingers.current.set(event.pointerId, point);
    setCamera((old) => {
      const zoomed = other
        ? keep({ ...old, zoom: old.zoom * (Math.hypot(point.x - other.x, point.y - other.y) / Math.max(20, Math.hypot(last.x - other.x, last.y - other.y))) }).zoom
        : old.zoom;
      // The spot of the land under the finger, or between the two, stays under it.
      const was = other ? { x: (last.x + other.x) / 2, y: (last.y + other.y) / 2 } : last;
      const is = other ? { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 } : point;
      const midX = window.innerWidth / 2;
      const midY = window.innerHeight * EYE;
      return keep({
        zoom: zoomed,
        x: old.x + (((was.x - midX) / old.zoom - (is.x - midX) / zoomed) / LAND_W) * 100,
        y: old.y + (((was.y - midY) / old.zoom - (is.y - midY) / zoomed) / LAND_H) * 100,
      });
    });
  }

  function lift(event: ReactPointerEvent) {
    fingers.current.delete(event.pointerId);
  }

  function zoom(by: number) {
    setGlide(420);
    setCamera((old) => keep({ ...old, zoom: old.zoom * by }));
  }

  return {
    camera,
    glide,
    zoom,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: lift,
      onPointerCancel: lift,
      onWheel: (event: ReactWheelEvent) => zoom(event.deltaY < 0 ? 1.2 : 1 / 1.2),
    },
  };
}

/** The places near one another fit on one screen; the far ones never share it with them. */
const MIN = 1.05;
const MAX = 2.2;

/** The map of this reading, under the finger. It moves only over what has been seen, and never shows how big the land is. */
export function MapSheet({ whole, onClose }: { /** After the end: the places of this reading, on the whole land. */ whole?: readonly WorldId[]; onClose: () => void }) {
  const atlas = useAtlas();
  const now = whole ?? atlas.now;
  const { ever } = atlas;
  const known = [...new Set([...now, ...ever])];
  const here = now.at(-1) ?? null;
  const seen = known.length ? known : (["fortress"] as const);
  const wide = LAND_W / LAND_H;
  const box: Box = whole ? { left: 2, right: 98, top: 2, bottom: 98 } : {
    left: Math.min(...seen.map((id) => WORLD[id].at[0] - WORLD[id].sight * 0.9)),
    right: Math.max(...seen.map((id) => WORLD[id].at[0] + WORLD[id].sight * 0.9)),
    top: Math.min(...seen.map((id) => WORLD[id].at[1] - WORLD[id].sight * 0.9 * wide)),
    bottom: Math.max(...seen.map((id) => WORLD[id].at[1] + WORLD[id].sight * 0.9 * wide)),
  };
  const middles = { x: seen.map((id) => WORLD[id].at[0]), y: seen.map((id) => WORLD[id].at[1]) };
  const at: Box = { left: Math.min(...middles.x), right: Math.max(...middles.x), top: Math.min(...middles.y), bottom: Math.max(...middles.y) };
  const { camera, glide, zoom, handlers } = useFingers(
    () => whole ? above() : over(here ?? "fortress", 1.25),
    { ...box, at, min: whole ? above().zoom : MIN, max: MAX },
  );
  useBack(true, onClose);

  return (
    <div className="map-scene" role="dialog" aria-modal="true" aria-label={UI.map}>
      <div className="map-view is-loose" {...handlers}>
        <WorldMap camera={camera} glide={glide} now={now} ever={ever} here={here} lost={whole !== undefined} />
      </div>
      <div className="map-edge" aria-hidden="true" />
      <header className="map-head">
        <h2>{UI.map}</h2>
        <DialogCloseButton onClose={onClose} />
      </header>
      <div className="map-tools">
        <button type="button" aria-label={UI.mapNear} onClick={() => zoom(1.45)}>+</button>
        <button type="button" aria-label={UI.mapFar} onClick={() => zoom(1 / 1.45)}>−</button>
      </div>
    </div>
  );
}

/** The whole land on the screen. */
function above(): Camera {
  return { x: 50, y: 48, zoom: Math.min((window.innerWidth * 0.93) / LAND_W, (window.innerHeight * 0.82) / LAND_H) };
}

const RISE_MS = 6500;

/**
 * After the end the camera rises from the last place until the whole land lies below. The walked
 * places stay clear; the others only glimmer in the fog, so the reader sees that there was more.
 */
export function MapFarewell({ now, onDone }: { now: readonly WorldId[]; onDone: () => void }) {
  const { ever } = useAtlas();
  const last = now.at(-1) ?? "fortress";
  const [risen, setRisen] = useState(false);
  const [ready, setReady] = useState(false);
  const [glide, setGlide] = useState(RISE_MS);
  const button = useRef<HTMLButtonElement>(null);
  useBack(true, onDone);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setGlide(0);
      setRisen(true);
      setReady(true);
      return;
    }
    const start = window.setTimeout(() => setRisen(true), 1100);
    const end = window.setTimeout(() => setReady(true), 1100 + RISE_MS);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
    };
  }, []);
  useEffect(() => {
    if (ready) button.current?.focus({ preventScroll: true });
  }, [ready]);

  function hurry() {
    if (ready) return;
    setGlide(700);
    setRisen(true);
    setReady(true);
  }

  return (
    <div className={risen ? "map-scene is-farewell is-risen" : "map-scene is-farewell"} role="dialog" aria-modal="true" aria-label={UI.map} onClick={hurry}
      style={{ "--rise": `${glide}ms` } as CSSProperties}>
      <div className="map-view">
        <WorldMap camera={risen ? above() : over(last)} glide={risen ? glide : 0} now={now} ever={ever} here={last} lost />
      </div>
      <div className="map-edge" aria-hidden="true" />
      <div className={ready ? "map-foot is-ready" : "map-foot"}>
        <button ref={button} type="button" className="film-main" disabled={!ready} onClick={(event) => { event.stopPropagation(); onDone(); }}>
          {UI.readOn}
        </button>
      </div>
    </div>
  );
}

/** The first decision: the fortress below, fog everywhere else, and three lights in it. */
export function MapDeparture({
  question,
  answers,
  lights,
  onGo,
}: {
  question: string;
  answers: Array<{ id: string; label: string }>;
  lights: Record<string, { x: number; y: number }>;
  onGo: (id: string) => void;
}) {
  const [at, setAt] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const open = answers.find((answer) => answer.id === at);
  const light = at ? lights[at] : undefined;
  const split = (label: string) => {
    const end = label.indexOf(". ");
    return end < 0 ? [label, ""] : [label.slice(0, end), label.slice(end + 2)];
  };
  useBack(at !== null && !leaving, () => setAt(null));

  function go(id: string) {
    haptic("choice");
    setLeaving(true);
    window.setTimeout(() => onGo(id), 900);
  }

  const map = useFingers(() => ({ x: 22, y: 74.5, zoom: 1.35 }), { left: 4, right: 39, top: 63, bottom: 95, min: 1.2, max: 2.2 });
  // Going means sinking into the light. Where it leads stays unseen.
  const camera: Camera = light && leaving ? { x: light.x, y: light.y, zoom: 2.6 }
    : light ? { x: light.x * 0.35 + 22 * 0.65, y: light.y * 0.5 + 80 * 0.5, zoom: 1.5 } : map.camera;
  return (
    <div className={leaving ? "map-scene is-inside is-leaving" : "map-scene is-inside"}>
      <div className="map-view is-loose" {...(open ? {} : map.handlers)}
        // Anywhere beside the lights leads back to the whole map; the phone's own "back" does the same.
        onClick={(event) => { if (open && !leaving && !(event.target as Element).closest("button")) setAt(null); }}>
        <WorldMap camera={camera} glide={leaving ? 1100 : open ? 900 : map.glide} now={["fortress"]} here="fortress">
          {answers.map((answer) => (
            <span key={answer.id} className="map-light-at" style={{ left: `${lights[answer.id]!.x}%`, top: `${lights[answer.id]!.y}%` }}>
              <button type="button" className={answer.id === at ? "map-light is-here" : at ? "map-light is-dim" : "map-light"}
                aria-expanded={answer.id === at} onClick={() => { haptic("choice"); setAt(answer.id === at ? null : answer.id); }}>
                <i aria-hidden="true" />
                <span>{split(answer.label)[0]}</span>
              </button>
            </span>
          ))}
        </WorldMap>
      </div>
      <div className="map-edge" aria-hidden="true" />
      <h1 className="film-line is-question map-question">{question}</h1>
      {open ? (
        <div className="film-map-sheet">
          <h2>{split(open.label)[0]}</h2>
          <p>{split(open.label)[1]}</p>
          <button type="button" className="film-main" disabled={leaving} onClick={() => go(open.id)}>{UI.goThere}</button>
        </div>
      ) : null}
      <div className="map-veil" aria-hidden="true" />
    </div>
  );
}
