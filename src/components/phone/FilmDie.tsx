const PIPS: Record<number, ReadonlyArray<readonly [number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[27, 27], [50, 50], [73, 73]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
};

/** A big die on the picture. `foe` is the red one, thrown from the other side. */
export function FilmDie({ value, rolling, foe, label }: { value: number; rolling: boolean; foe?: boolean; label: string }) {
  return (
    <span className={["film-die", foe ? "is-foe" : "", rolling ? "is-rolling" : "is-still"].filter(Boolean).join(" ")}>
      <svg viewBox="0 0 100 100" role="img" aria-label={rolling ? label : `${label}: ${value}`}>
        <rect className="film-die-body" x="3" y="3" width="94" height="94" rx="17" />
        <rect className="film-die-edge" x="9" y="9" width="82" height="82" rx="13" />
        {(PIPS[value] ?? PIPS[1]!).map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="9" />)}
      </svg>
    </span>
  );
}
