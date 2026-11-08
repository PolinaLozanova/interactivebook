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
}: {
  value?: number;
  rolling?: boolean;
  delay?: number;
}) {
  const [face, setFace] = useState<number | undefined>(value);

  useEffect(() => {
    if (!rolling) {
      setFace(value);
      return;
    }
    setFace(undefined);
    let frame = 1;
    let interval = 0;
    const start = window.setTimeout(() => {
      setFace(1);
      interval = window.setInterval(() => {
        frame = frame === 6 ? 1 : frame + 1;
        setFace(frame);
      }, 70);
    }, delay);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(interval);
    };
  }, [rolling, value, delay]);

  const pips = face ? (PIPS[face] ?? []) : [];
  return (
    <span
      className={rolling ? "ivory-die rolling" : "ivory-die"}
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
