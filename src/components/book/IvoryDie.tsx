import { useEffect, useState } from "react";

const PIPS: Record<number, number[]> = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};

export function IvoryDie({
  value,
  rolling = false,
  delay = 0,
  duration = 500,
}: {
  value?: number;
  rolling?: boolean;
  delay?: number;
  duration?: number;
}) {
  const [face, setFace] = useState<number | undefined>(value);
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    if (!rolling || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSpinning(false);
      setFace(value);
      return;
    }
    setSpinning(false);
    setFace(undefined);
    let frame = 1;
    let interval = 0;
    const start = window.setTimeout(() => {
      setSpinning(true);
      setFace(1);
      interval = window.setInterval(() => {
        frame = frame === 6 ? 1 : frame + 1;
        setFace(frame);
      }, 70);
    }, delay);
    const stop = window.setTimeout(() => {
      window.clearInterval(interval);
      setSpinning(false);
      setFace(value);
    }, delay + duration);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(stop);
      window.clearInterval(interval);
    };
  }, [rolling, value, delay, duration]);

  const pips = face ? (PIPS[face] ?? []) : [];
  return (
    <span
      className={spinning ? "ivory-die rolling" : "ivory-die"}
      aria-hidden="true"
    >
      {Array.from({ length: 9 }, (_, index) => (
        <span
          key={index}
          className={pips.includes(index + 1) ? "ivory-pip on" : "ivory-pip"}
        />
      ))}
    </span>
  );
}
