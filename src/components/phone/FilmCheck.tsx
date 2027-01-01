import { useEffect, useRef, useState } from "react";
import { getAudio } from "@/audio/audio";
import { prefersReducedMotion } from "./motion";
import { pictureSrc } from "@/content/film";
import { UI } from "@/content/ui";
import { FilmDie } from "./FilmDie";
import { haptic } from "./haptics";
import { useBack } from "./useBack";
import { useTumble } from "./useTumble";

const TUMBLE_MS = 1200;

/** One die decides: the picture stays, the die hangs over it, and only then the words go on. */
export function FilmCheck({
  picture,
  title,
  text,
  need,
  value,
  outcome,
  bad,
  rollLabel,
  goLabel,
  onRoll,
  onGo,
  onClose,
}: {
  picture: string;
  title: string;
  text?: string | null;
  need?: string;
  value?: number;
  outcome: readonly string[];
  bad?: boolean;
  rollLabel: string;
  goLabel: string;
  onRoll: () => void;
  onGo: () => void;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<"idle" | "rolling" | "done">(value == null ? "idle" : "done");
  const known = useRef(value);
  const tumble = useTumble(phase === "rolling");
  const button = useRef<HTMLButtonElement>(null);
  useBack(true, value == null ? onClose : phase === "done" ? onGo : () => {});

  useEffect(() => {
    if (value == null || known.current === value) return;
    known.current = value;
    getAudio().playEffect("diceRoll");
    const end = () => {
      setPhase("done");
      getAudio().playEffect(bad ? "hurt" : "diceLand");
      haptic(bad ? "hurt" : "land");
    };
    if (prefersReducedMotion()) {
      end();
      return;
    }
    setPhase("rolling");
    haptic("roll");
    const id = window.setTimeout(end, TUMBLE_MS);
    return () => window.clearTimeout(id);
  }, [value, bad]);

  useEffect(() => {
    if (phase !== "rolling") button.current?.focus({ preventScroll: true });
  }, [phase]);

  const done = phase === "done" && value != null;
  return (
    <div className={["film-check", phase === "rolling" ? "is-rolling" : ""].join(" ")} role="dialog" aria-modal="true" aria-label={title}>
      <img className="film-picture is-shown" src={pictureSrc(picture)} alt="" />
      <div className={done && bad ? "film-pain is-felt" : "film-pain"} aria-hidden="true" />
      <div className="film-shade" aria-hidden="true" />
      <div className="film-check-die">
        <FilmDie value={done ? value : tumble} rolling={phase === "rolling"} label={UI.die} />
      </div>
      <div className="film-check-copy" aria-live="polite">
        {done ? outcome.map((line) => <p key={line} className="film-line">{line}</p>)
          : text ? <p className="film-line">{text}</p> : null}
        {!done && need ? <p className="film-need">{need}</p> : null}
        <button ref={button} type="button" className="film-main" disabled={phase === "rolling"} onClick={done ? onGo : onRoll}>
          {done ? goLabel : phase === "rolling" ? "…" : rollLabel}
        </button>
      </div>
    </div>
  );
}
