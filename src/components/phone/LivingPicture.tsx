import { useEffect, useRef, useState, type CSSProperties } from "react";
import { prefersReducedMotion } from "./motion";
import { isMemory, pictureSrc } from "@/content/film";
import { LIFTED } from "@/content/filmLift";
import { bringToLife, livingEnabled, livingOf } from "./living";

/** One painting of the story: as it was painted, and over it the same one with its fire, rain or mist. */
export function LivingPicture({ name, look, top, settled }: {
  name: string;
  look: string;
  /** Only the painting that is being read moves. */
  top: boolean;
  /** The one before it was a memory too: the colour is already gone. */
  settled: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [kind] = useState(() => (livingEnabled() ? livingOf(name) : null));
  const [state, setState] = useState<"waiting" | "alive" | "plain">(kind ? "waiting" : "plain");
  const first = useRef(settled);

  useEffect(() => {
    if (!kind || !top || !canvas.current) return;
    return bringToLife(canvas.current, {
      name,
      src: pictureSrc(name),
      kind,
      settled: first.current,
      still: prefersReducedMotion(),
      onReady: () => setState("alive"),
      onFail: () => setState("plain"),
    });
  }, [kind, name, top]);

  const grey = isMemory(name) && (state === "plain" || settled);
  const lift = LIFTED[name];
  const painting = (
    <>
      <img src={pictureSrc(name)} alt="" draggable={false} style={{ transform: look }}
        className={grey ? "film-picture is-shown is-memory" : "film-picture is-shown"} />
      {kind && state !== "plain" ? (
        <canvas ref={canvas} style={{ transform: look }} className={state === "alive" ? "film-picture is-alive is-shown" : "film-picture is-alive"} />
      ) : null}
    </>
  );
  return lift ? <div className="film-lift" style={{ "--lift": lift / 100 } as CSSProperties}>{painting}</div> : painting;
}
