import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { prefersReducedMotion } from "./motion";
import { applyCast } from "@/content/cast";
import { TRAILS, WORLD, WORLD_IDS, type Point, type WorldId } from "@/content/world";

/** The drawing in its own pixels. The fog reaches past every edge, so no edge is ever seen. */
export const LAND_W = 900;
export const LAND_H = 1200;
const OVER = 0.5;
const GRAIN = 3;
const OPEN_MS = 2400;

export type Camera = { x: number; y: number; zoom: number };

/** The same drawing in twelve sharp squares. Only those under a near camera are loaded. */
const TILE = 300;

function tilesNear(camera: Camera): Array<[col: number, row: number]> {
  if (camera.zoom < 0.95) return [];
  const x = (camera.x / 100) * LAND_W;
  const y = (camera.y / 100) * LAND_H;
  const wide = Math.max(230, window.innerWidth / camera.zoom / 2 + 60);
  const high = Math.max(300, window.innerHeight / camera.zoom / 2 + 60);
  const tiles: Array<[number, number]> = [];
  for (let row = 0; row < LAND_H / TILE; row += 1) {
    for (let col = 0; col < LAND_W / TILE; col += 1) {
      if (Math.abs((col + 0.5) * TILE - x) < wide + TILE / 2 && Math.abs((row + 0.5) * TILE - y) < high + TILE / 2) tiles.push([col, row]);
    }
  }
  return tiles;
}

let fog: HTMLImageElement | null = null;

function loadFog(): Promise<HTMLImageElement> {
  if (fog?.complete && fog.naturalWidth) return Promise.resolve(fog);
  return new Promise((resolve) => {
    fog = new Image();
    fog.onload = () => resolve(fog!);
    fog.onerror = () => resolve(fog!);
    fog.src = "/images/film/fog.webp";
  });
}

export function trailBetween(from: WorldId, to: WorldId): readonly Point[] | null {
  const forth = TRAILS[`${from}-${to}`];
  if (forth) return forth;
  const back = TRAILS[`${to}-${from}`];
  return back ? [...back].reverse() : null;
}

type Hole = { x: number; y: number; r: number; clear: number };

/** An uneven opening: one big soft circle and smaller ones around it, always the same for a place. */
function opening(x: number, y: number, r: number, clear: number, seed: number): Hole[] {
  const holes: Hole[] = [{ x, y, r, clear }];
  for (let at = 0; at < 8; at += 1) {
    const turn = (at / 8) * Math.PI * 2 + seed;
    const far = r * (0.55 + 0.3 * Math.abs(Math.sin(seed * 7.3 + at * 2.1)));
    holes.push({ x: x + Math.cos(turn) * far, y: y + Math.sin(turn) * far * 0.85, r: r * (0.42 + 0.2 * Math.abs(Math.cos(seed * 3.1 + at))), clear: clear * 0.8 });
  }
  return holes;
}

function holesFor(id: WorldId, clear: number): Hole[] {
  const { at, sight } = WORLD[id];
  return opening((at[0] / 100) * LAND_W, (at[1] / 100) * LAND_H, (sight / 100) * LAND_W, clear, id.length + at[0]);
}

function holesAlong(points: readonly Point[], share: number): Hole[] {
  return points.slice(0, Math.max(1, Math.ceil(points.length * share)))
    .map(([x, y]) => ({ x: (x / 100) * LAND_W, y: (y / 100) * LAND_H, r: LAND_W * 0.055, clear: 0.9 }));
}

function drawFog(canvas: HTMLCanvasElement, pattern: HTMLImageElement, holes: Hole[]): void {
  const pen = canvas.getContext("2d");
  if (!pen) return;
  pen.globalCompositeOperation = "source-over";
  pen.clearRect(0, 0, canvas.width, canvas.height);
  if (pattern.naturalWidth) {
    const size = 420;
    for (let x = 0; x < canvas.width; x += size) {
      for (let y = 0; y < canvas.height; y += size) pen.drawImage(pattern, x, y, size, size);
    }
  } else {
    pen.fillStyle = "#6d7375";
    pen.fillRect(0, 0, canvas.width, canvas.height);
  }
  pen.globalCompositeOperation = "destination-out";
  for (const hole of holes) {
    if (hole.r <= 1) continue;
    const x = (hole.x + LAND_W * OVER) / GRAIN;
    const y = (hole.y + LAND_H * OVER) / GRAIN;
    const r = hole.r / GRAIN;
    const light = pen.createRadialGradient(x, y, r * 0.62, x, y, r);
    light.addColorStop(0, `rgba(0,0,0,${hole.clear})`);
    light.addColorStop(0.5, `rgba(0,0,0,${hole.clear * 0.7})`);
    light.addColorStop(1, "rgba(0,0,0,0)");
    pen.fillStyle = light;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

export function WorldMap({
  camera,
  glide = 0,
  now,
  ever = [],
  opens = null,
  here = null,
  names = true,
  lost = false,
  children,
}: {
  camera: Camera;
  /** How long the camera travels to its place, in milliseconds. */
  glide?: number;
  now: readonly WorldId[];
  /** Places from earlier readings: seen through thin fog. */
  ever?: readonly WorldId[];
  /** The place whose fog parts now. */
  opens?: WorldId | null;
  here?: WorldId | null;
  names?: boolean;
  /** Seen from above at the end: what was never reached shows dimly through the fog, without a name. */
  lost?: boolean;
  children?: ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const lit = now.join();
  const old = ever.filter((id) => !now.includes(id)).join();

  useEffect(() => {
    let frame = 0;
    let gone = false;
    const seen = (lit ? lit.split(",") : []) as WorldId[];
    const thin = (old ? old.split(",") : []) as WorldId[];
    const still: Hole[] = [
      ...(lost ? WORLD_IDS.filter((id) => !seen.includes(id) && !thin.includes(id)).flatMap((id) => holesFor(id, 0.2)) : []),
      ...thin.flatMap((id) => holesFor(id, 0.42)),
      ...seen.filter((id) => id !== opens).flatMap((id) => holesFor(id, 1)),
    ];
    seen.forEach((id, at) => {
      const before = seen[at - 1];
      const trail = before && id !== opens ? trailBetween(before, id) : null;
      if (trail) still.push(...holesAlong(trail, 1));
    });
    void loadFog().then((pattern) => {
      const sheet = canvas.current;
      if (gone || !sheet) return;
      const at = opens ? seen.indexOf(opens) : -1;
      const before = at > 0 ? seen[at - 1] : undefined;
      const trail = opens && before ? trailBetween(before, opens) : null;
      const paint = (share: number) => {
        const ease = 1 - (1 - share) ** 3;
        const grown = opens ? holesFor(opens, 1).map((hole) => ({ ...hole, r: hole.r * ease, clear: hole.clear * Math.min(1, share * 1.6) })) : [];
        drawFog(sheet, pattern, [...still, ...(trail ? holesAlong(trail, Math.min(1, share * 1.4)) : []), ...grown]);
      };
      if (!opens || prefersReducedMotion()) {
        paint(1);
        return;
      }
      paint(0);
      const began = performance.now() + Math.max(0, glide - 700);
      const step = (time: number) => {
        const share = Math.min(1, Math.max(0, (time - began) / OPEN_MS));
        paint(share);
        if (share < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
    };
  }, [lit, old, opens, glide, lost]);

  const shown = [...now, ...ever.filter((id) => !now.includes(id))];
  const unseen = lost ? WORLD_IDS.filter((id) => !shown.includes(id)) : [];
  return (
    <div
      className={camera.zoom < 0.8 ? "world is-far" : "world"}
      style={{
        "--zoom": camera.zoom,
        width: LAND_W,
        height: LAND_H,
        transform: `translate(${(-camera.x / 100) * LAND_W * camera.zoom}px, ${(-camera.y / 100) * LAND_H * camera.zoom}px) scale(${camera.zoom})`,
        transition: glide ? `transform ${glide}ms cubic-bezier(0.45, 0.05, 0.2, 1)` : "none",
      } as CSSProperties}
    >
      <div className="world-drawing">
      <img className="world-land" src="/images/film/world.webp" alt="" draggable={false} />
      {tilesNear(camera).map(([col, row]) => (
        <img key={`${col}-${row}`} className="world-tile" src={`/images/film/world-${row}${col}.webp`} alt="" draggable={false}
          style={{ left: col * TILE, top: row * TILE, width: TILE, height: TILE }} />
      ))}
      </div>
      <svg className="world-way" viewBox={`0 0 ${LAND_W} ${LAND_H}`} aria-hidden="true">
        {now.map((id, at) => {
          const before = now[at - 1];
          const trail = before ? trailBetween(before, id) : null;
          if (!before || !trail) return null;
          const line = [WORLD[before].at, ...trail, WORLD[id].at].map(([x, y]) => `${(x / 100) * LAND_W},${(y / 100) * LAND_H}`).join(" ");
          return <polyline key={id} points={line} />;
        })}
      </svg>
      <canvas
        ref={canvas}
        className="world-fog"
        width={Math.round((LAND_W * (1 + 2 * OVER)) / GRAIN)}
        height={Math.round((LAND_H * (1 + 2 * OVER)) / GRAIN)}
        style={{ left: -LAND_W * OVER, top: -LAND_H * OVER, width: LAND_W * (1 + 2 * OVER), height: LAND_H * (1 + 2 * OVER) }}
        aria-hidden="true"
      />
      {unseen.map((id, at) => (
        <i key={id} className="world-lost" aria-hidden="true"
          style={{ left: `${WORLD[id].at[0]}%`, top: `${WORLD[id].at[1]}%`, "--wait": `${at * -1.3}s` } as CSSProperties} />
      ))}
      {names ? shown.map((id) => (
        <span
          key={id}
          className={["world-name", id === here ? "is-here" : "", now.includes(id) ? "" : "is-old", id === opens ? "is-new" : "", `at-${WORLD[id].side}`].filter(Boolean).join(" ")}
          style={{ left: `${WORLD[id].at[0]}%`, top: `${WORLD[id].at[1]}%`, animationDelay: id === opens ? `${glide + 500}ms` : undefined }}
        >
          <i aria-hidden="true" />
          <span>{applyCast(WORLD[id].title)}</span>
        </span>
      )) : null}
      {children}
    </div>
  );
}
