import { useEffect, useRef, useState, type ReactNode } from "react";
import { getAudio } from "@/audio/audio";
import { UI } from "@/content/ui";
import { haptic } from "./haptics";

export const HOLD_MS = 700;

/**
 * A decision is held, not touched: turning the story quickly can never decide anything. A short
 * touch only says how it is done. A keyboard or a screen reader decides with its own single press.
 */
export function HoldButton({
  onHold,
  disabled,
  className,
  pressed,
  children,
}: {
  onHold: () => void;
  disabled?: boolean;
  className?: string;
  pressed?: boolean;
  children: ReactNode;
}) {
  const [held, setHeld] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef(0);
  const touched = useRef(false);
  const born = useRef(0);

  useEffect(() => {
    born.current = performance.now();
    return () => window.clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (!hint) return;
    const id = window.setTimeout(() => setHint(false), 1800);
    return () => window.clearTimeout(id);
  }, [hint]);

  function commit() {
    window.clearTimeout(timer.current);
    setHeld(false);
    haptic("choice");
    getAudio().unlock();
    getAudio().playEffect("choose");
    onHold();
  }

  function drop() {
    window.clearTimeout(timer.current);
    setHeld(false);
  }

  return (
    <button
      type="button"
      data-quiet="true"
      className={["film-choice", held ? "is-held" : "", className].filter(Boolean).join(" ")}
      disabled={disabled}
      aria-pressed={pressed}
      onPointerDown={(event) => {
        if (disabled || !event.isPrimary || event.button !== 0) return;
        touched.current = true;
        setHint(false);
        setHeld(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => { touched.current = false; commit(); }, HOLD_MS);
      }}
      onPointerUp={drop}
      onPointerLeave={drop}
      onPointerCancel={() => { touched.current = false; drop(); }}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        if (touched.current) {
          touched.current = false;
          setHint(true);
          return;
        }
        // A click that comes with the answer itself was meant for the beat before it.
        if (performance.now() - born.current > 400) commit();
      }}
    >
      <span className="film-seal" aria-hidden="true">
        <svg viewBox="0 0 64 64">
          <circle className="film-seal-way" cx="32" cy="32" r="30" />
          <circle className="film-seal-ring" cx="32" cy="32" r="30" pathLength="1" style={{ transitionDuration: held ? `${HOLD_MS}ms` : "180ms" }} />
        </svg>
      </span>
      <span className="film-choice-copy">{children}</span>
      {hint ? <span className="film-choice-hint" role="status">{UI.holdHint}</span> : null}
    </button>
  );
}
